package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.common.PageResponse;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.UserRepository;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Decides who can do what. The status rules themselves live in {@link ServiceRequest}. */
@Service
class RequestService {

    private final ServiceRequestRepository requests;
    private final UserRepository users;

    RequestService(ServiceRequestRepository requests, UserRepository users) {
        this.requests = requests;
        this.users = users;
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

    @Transactional
    public RequestResponse create(RequestDetails details, CurrentUser user) {
        return save(new ServiceRequest(users.getReferenceById(user.id()), details.title().trim(),
                details.description().trim(), details.category(), details.priority()));
    }

    /** Admins can see other people's requests but not rewrite them. */
    @Transactional
    public RequestResponse edit(long id, RequestDetails details, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        if (!isOwner(request, user)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only the owner can edit a request.");
        }
        request.edit(details.title().trim(), details.description().trim(), details.category(), details.priority());
        return save(request);
    }

    /** The caller must be an admin, or the owner cancelling their request. */
    @Transactional
    public RequestResponse changeStatus(long id, RequestStatus next, CurrentUser user) {
        ServiceRequest request = findVisible(id, user);
        request.changeStatus(next);
        return save(request);
    }

    /** Someone else's request looks the same as a missing one, so ids do not reveal what exists. */
    private ServiceRequest findVisible(long id, CurrentUser user) {
        return requests.findById(id)
                .filter(request -> isAdmin(user) || isOwner(request, user))
                .orElseThrow(() -> ApiException.notFound("This request was not found."));
    }

    /** Flushes, so the response contains the new id and update time. */
    private RequestResponse save(ServiceRequest request) {
        return RequestResponse.from(requests.saveAndFlush(request));
    }

    private static boolean isAdmin(CurrentUser user) {
        return user.role() == Role.ADMIN;
    }

    private static boolean isOwner(ServiceRequest request, CurrentUser user) {
        return request.getUser().getId().equals(user.id());
    }
}
