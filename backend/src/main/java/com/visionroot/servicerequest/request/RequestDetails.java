package com.visionroot.servicerequest.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The fields an owner can write. Status and owner are left out on purpose, so sending them has no effect. */
record RequestDetails(
        @NotBlank(message = "Title is required")
        @Size(max = 150, message = "Title must be at most 150 characters")
        @Pattern(regexp = NO_NUL, message = "Title contains an invalid character")
        String title,

        @NotBlank(message = "Description is required")
        @Size(max = 4000, message = "Description must be at most 4000 characters")
        @Pattern(regexp = NO_NUL, message = "Description contains an invalid character")
        String description,

        @NotNull(message = "Category is required")
        RequestCategory category,

        @NotNull(message = "Priority is required")
        RequestPriority priority) {

    /** PostgreSQL cannot store the NUL character in text. */
    static final String NO_NUL = "[^\\x00]*";
}
