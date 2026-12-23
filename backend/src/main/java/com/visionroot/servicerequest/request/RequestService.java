package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.common.PageResponse;
import com.visionroot.servicerequest.mail.Email;
import com.visionroot.servicerequest.mail.MailProperties;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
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
    private final MailProperties mail;
    private final ApplicationEventPublisher events;

    RequestService(ServiceRequestRepository requests, StatusChangeRepository statusChanges, UserRepository users,
            MailProperties mail, ApplicationEventPublisher events) {
        this.requests = requests;
        this.statusChanges = statusChanges;
        this.users = users;
        this.mail = mail;
        this.events = events;
    }

    /** Admins see every request, and users only their own. */
    @Transactional(readOnly = true)
    public PageResponse<RequestResponse> list(RequestQuery query, CurrentUser user) {
        Specification<ServiceRequest> filter = RequestSpecifications.matching(query);
        if (!isAdmin(user)) {
            filter = filter.and(RequestSpecifications.ownedBy(user.id()));
        }
        return PageResponse.from(requests.findAll(filter, query.toPageable()), RequestResponse::from);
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

    @Transactional
    public RequestResponse create(RequestDetails details, CurrentUser user) {
        return save(new ServiceRequest(users.getReferenceById(user.id()), details.title().trim(),
                details.description().trim(), details.category(), details.priority()));
    }

    /** Admins can see other people's requests but not rewrite them. */
    @Transactional
    public RequestResponse edit(long id, RequestDetails details, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        if (!request.isOwnedBy(user)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only the owner can edit a request.");
        }
        request.edit(details.title().trim(), details.description().trim(), details.category(), details.priority());
        return save(request);
    }

    /** The caller must be an admin. */
    @Transactional
    public RequestResponse changeStatus(long id, RequestStatus next, CurrentUser user) {
        return changeStatus(id, next, null, user);
    }

    /** For the owner or an admin. The message is null when none was given. */
    @Transactional
    public RequestResponse cancel(long id, String message, CurrentUser user) {
        return changeStatus(id, RequestStatus.CANCELLED, message, user);
    }

    private RequestResponse changeStatus(long id, RequestStatus next, String message, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        RequestStatus previous = request.getStatus();
        request.changeStatus(next);
        RequestResponse saved = save(request);
        // Same transaction, so a status never changes without a history entry.
        statusChanges.save(new StatusChange(request, previous, next, users.getReferenceById(user.id()), message));
        if (!request.isOwnedBy(user)) {
            notifyOwner(request, message);
        }
        return saved;
    }

    private void notifyOwner(ServiceRequest request, String message) {
        User owner = request.getUser();
        if (!owner.isActive()) {
            return;
        }
        String status = switch (request.getStatus()) {
            case PENDING -> "pending";
            case IN_PROGRESS -> "in progress";
            case RESOLVED -> "resolved";
            case CANCELLED -> "cancelled";
        };
        // The title stays out of the subject, because people sometimes put private details in it.
        events.publishEvent(new Email(owner.getEmail(), "Your request is now " + status, """
                Hello %s,

                Your request "%s" is now %s.
                %s
                %s
                """.formatted(owner.getName(), request.getTitle(), status,
                message == null ? "" : "\nMessage: " + message + "\n",
                mail.link("/requests/" + request.getId()))));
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
