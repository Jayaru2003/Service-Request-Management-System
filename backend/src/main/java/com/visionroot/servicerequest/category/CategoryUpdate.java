package com.visionroot.servicerequest.category;

import com.visionroot.servicerequest.common.TextSearch;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** A partial update: a missing field is left unchanged. */
record CategoryUpdate(
        // Not @NotBlank, which would also refuse a missing name.
        @Pattern(regexp = "(?s).*\\S.*", message = "Name is required")
        @Size(max = 40, message = "Name must be at most 40 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Name contains an invalid character")
        String name,

        Boolean active) {

    boolean isEmpty() {
        return name == null && active == null;
    }
}
