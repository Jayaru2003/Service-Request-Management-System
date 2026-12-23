package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.common.TextSearch;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

record NewComment(
        @NotBlank(message = "Comment is required")
        @Size(max = 2000, message = "Comment must be at most 2000 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Comment contains an invalid character")
        String text) {
}
