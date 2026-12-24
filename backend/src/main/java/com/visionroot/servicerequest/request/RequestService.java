package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.category.Category;
import com.visionroot.servicerequest.category.CategoryRepository;
import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.common.PageResponse;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Decides who can do what. The status rules themselves live in {@link ServiceRequest}. */
@Service
class RequestService {

    private final ServiceRequestRepository requests;
    private final StatusChangeRepository statusChanges;
    private final UserRepository users;
    private final CommentRepository comments;
    private final RequestEditRepository edits;
    private final CategoryRepository categories;
    private final RequestEmails emails;

    RequestService(ServiceRequestRepository requests, StatusChangeRepository statusChanges, UserRepository users,
            CommentRepository comments, RequestEditRepository edits, CategoryRepository categories,
            RequestEmails emails) {
        this.requests = requests;
        this.statusChanges = statusChanges;
        this.users = users;
        this.comments = comments;
        this.edits = edits;
        this.categories = categories;
        this.emails = emails;
    }

    /** Admins see every request, and users only their own. */
    @Transactional(readOnly = true)
    public PageResponse<RequestResponse> list(RequestQuery query, CurrentUser user) {
        return PageResponse.from(requests.findAll(visible(query, user), query.toPageable()), RequestResponse::from);
    }

    /** Every request that matches, without pages, as a CSV file. */
    @Transactional(readOnly = true)
    public String export(RequestQuery query, CurrentUser user) {
        Map<String, String> categoryNames = categories.findAll().stream()
                .collect(Collectors.toMap(Category::getCode, Category::getName));
        return RequestCsv.write(requests.findAll(visible(query, user), query.toSort()).stream()
                .map(RequestResponse::from).toList(), categoryNames);
    }

    private static Specification<ServiceRequest> visible(RequestQuery query, CurrentUser user) {
        Specification<ServiceRequest> filter = RequestSpecifications.matching(query);
        if (!isAdmin(user)) {
            filter = filter.and(RequestSpecifications.ownedBy(user.id()));
        }
        return filter;
    }

    @Transactional(readOnly = true)
    public RequestResponse get(long id, CurrentUser user) {
        return RequestResponse.from(findVisible(id, user));
    }

    @Transactional(readOnly = true)
    public List<StatusChangeResponse> history(long id, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        return statusChanges.findByRequestIdOrderById(request.getId()).stream()
                .map(StatusChangeResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RequestEditResponse> edits(long id, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        return edits.findByRequestIdOrderById(request.getId()).stream()
                .map(RequestEditResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> comments(long id, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        return comments.findByRequestIdOrderById(request.getId()).stream()
                .map(CommentResponse::from)
                .toList();
    }

    /** Also works on a closed request, so people can still say that something is not right. */
    @Transactional
    public CommentResponse comment(long id, NewComment comment, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        String text = comment.text().trim();
        Comment saved = comments.saveAndFlush(new Comment(request, users.getReferenceById(user.id()), text));
        emails.commented(request, text, user);
        return CommentResponse.from(saved);
    }

    @Transactional
    public RequestResponse create(RequestDetails details, CurrentUser user) {
        requireActiveCategory(details.category());
        ServiceRequest request = new ServiceRequest(users.getReferenceById(user.id()), details.title().trim(),
                details.description().trim(), details.category(), details.priority());
        RequestResponse saved = save(request);
        emails.created(request, user);
        return saved;
    }

    /** Admins can see other people's requests but not rewrite them. */
    @Transactional
    public RequestResponse edit(long id, RequestDetails details, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        if (!request.isOwnedBy(user)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only the owner can edit a request.");
        }
        if (details.revision() != null) {
            request.requireRevision(details.revision());
        }
        if (!details.category().equals(request.getCategory())) {
            // A request can keep a category that was deactivated later.
            requireActiveCategory(details.category());
        }
        String title = details.title().trim();
        String description = details.description().trim();
        User editor = users.getReferenceById(user.id());
        List<RequestEdit> changes = Stream.of(
                        new RequestEdit(request, EditedField.TITLE, request.getTitle(), title, editor),
                        new RequestEdit(request, EditedField.DESCRIPTION, request.getDescription(), description, editor),
                        new RequestEdit(request, EditedField.CATEGORY, request.getCategory(), details.category(), editor),
                        new RequestEdit(request, EditedField.PRIORITY, request.getPriority().name(),
                                details.priority().name(), editor))
                .filter(change -> !change.getOldValue().equals(change.getNewValue()))
                .toList();
        request.edit(title, description, details.category(), details.priority());
        // Same transaction, so nothing changes without a history entry.
        edits.saveAll(changes);
        return save(request);
    }

    /** The caller must be an admin, or the owner cancelling their request. The message is optional. */
    @Transactional
    public RequestResponse changeStatus(long id, RequestStatus next, String text, CurrentUser user) {
        String message = text == null || text.isBlank() ? null : text.trim();
        ServiceRequest request = findVisible(id, user);
        RequestStatus previous = request.getStatus();
        request.changeStatus(next);
        RequestResponse saved = save(request);
        // Same transaction, so a status never changes without a history entry.
        statusChanges.save(new StatusChange(request, previous, next, users.getReferenceById(user.id()), message));
        emails.statusChanged(request, message, user);
        return saved;
    }

    private void requireActiveCategory(String code) {
        if (!categories.existsByCodeAndActiveTrue(code)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CATEGORY_UNAVAILABLE",
                    "This category is not available. Choose another one.");
        }
    }

    /** Someone else's request looks the same as a missing one, so ids do not reveal what exists. */
    private ServiceRequest findVisible(long id, CurrentUser user) {
        return requests.findById(id)
                .filter(request -> request.isVisibleTo(user))
                .orElseThrow(ServiceRequest::notFound);
    }

    /** Flushes, so the response contains the new id and update time. */
    private RequestResponse save(ServiceRequest request) {
        return RequestResponse.from(requests.saveAndFlush(request));
    }

    private static boolean isAdmin(CurrentUser user) {
        return user.role() == Role.ADMIN;
    }
}
