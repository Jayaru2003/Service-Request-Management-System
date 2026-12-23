package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.common.TextSearch;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** What can be sent when cancelling. The message is optional, and the owner and admins can read it. */
record Cancellation(
        @Size(max = 500, message = "Message must be at most 500 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Message contains an invalid character")
        String message) {

    /** The trimmed message, or null when there is nothing to show. */
    String messageOrNull() {
        return message == null || message.isBlank() ? null : message.trim();
    }
}
