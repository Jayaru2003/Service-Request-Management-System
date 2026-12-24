package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.common.TextSearch;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The fields an owner can write. Status and owner are left out on purpose, so sending them has no effect. */
record RequestDetails(
        @NotBlank(message = "Title is required")
        @Size(max = 150, message = "Title must be at most 150 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Title contains an invalid character")
        String title,

        @NotBlank(message = "Description is required")
        @Size(max = 4000, message = "Description must be at most 4000 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Description contains an invalid character")
        String description,

        @Schema(description = "The code of an active category")
        @NotBlank(message = "Category is required")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Category contains an invalid character")
        String category,

        @NotNull(message = "Priority is required")
        RequestPriority priority,

        @Schema(description = "Only for editing: the revision the edit started from. If the request was edited since, "
                + "the edit is refused. Leave it out to save anyway.")
        Integer revision) {
}
