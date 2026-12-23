package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.user.User;
import java.time.Instant;

record RequestResponse(
        Long id,
        String title,
        String description,
        RequestCategory category,
        RequestPriority priority,
        RequestStatus status,
        Owner owner,
        int revision,
        Instant createdAt,
        Instant updatedAt) {

    record Owner(Long id, String name, String email) {
    }

    static RequestResponse from(ServiceRequest request) {
        User user = request.getUser();
        return new RequestResponse(request.getId(), request.getTitle(), request.getDescription(),
                request.getCategory(), request.getPriority(), request.getStatus(),
                new Owner(user.getId(), user.getName(), user.getEmail()),
                request.getRevision(),
                request.getCreatedAt(), request.getUpdatedAt());
    }
}
