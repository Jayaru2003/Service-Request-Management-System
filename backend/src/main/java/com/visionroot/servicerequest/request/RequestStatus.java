package com.visionroot.servicerequest.request;

/** The request workflow. RESOLVED and CANCELLED are final. */
public enum RequestStatus {
    PENDING,
    IN_PROGRESS,
    RESOLVED,
    CANCELLED;

    public boolean canTransitionTo(RequestStatus next) {
        return switch (this) {
            case PENDING -> next == IN_PROGRESS || next == CANCELLED;
            case IN_PROGRESS -> next == RESOLVED || next == CANCELLED;
            case RESOLVED, CANCELLED -> false;
        };
    }
}
