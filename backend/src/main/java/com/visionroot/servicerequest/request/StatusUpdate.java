package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.common.TextSearch;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The message is optional, for example to explain how a problem was solved. */
record StatusUpdate(
        @NotNull(message = "Status is required")
        RequestStatus status,

        @Size(max = 500, message = "Message must be at most 500 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Message contains an invalid character")
        String message) {
}
