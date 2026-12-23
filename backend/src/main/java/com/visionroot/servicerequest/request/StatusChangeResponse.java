package com.visionroot.servicerequest.request;

import java.time.Instant;

/** Shows who made the change by name only, because owners see this too. */
record StatusChangeResponse(Long id, RequestStatus from, RequestStatus to, String changedBy, Instant changedAt,
        String message) {

    static StatusChangeResponse from(StatusChange change) {
        return new StatusChangeResponse(change.getId(), change.getFromStatus(), change.getToStatus(),
                change.getChangedBy().getName(), change.getChangedAt(), change.getMessage());
    }
}
