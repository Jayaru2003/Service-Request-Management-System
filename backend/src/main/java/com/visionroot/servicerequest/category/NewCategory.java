package com.visionroot.servicerequest.category;

import com.visionroot.servicerequest.common.TextSearch;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

record NewCategory(
        @NotBlank(message = "Name is required")
        @Size(max = 40, message = "Name must be at most 40 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Name contains an invalid character")
        String name) {
}
