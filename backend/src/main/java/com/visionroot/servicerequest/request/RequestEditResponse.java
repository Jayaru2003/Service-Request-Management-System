package com.visionroot.servicerequest.request;

import java.time.Instant;

/** Shows who made the change by name only, like the status history. */
record RequestEditResponse(Long id, EditedField field, String from, String to, String changedBy, Instant changedAt) {

    static RequestEditResponse from(RequestEdit edit) {
        return new RequestEditResponse(edit.getId(), edit.getField(), edit.getOldValue(), edit.getNewValue(),
                edit.getChangedBy().getName(), edit.getChangedAt());
    }
}
