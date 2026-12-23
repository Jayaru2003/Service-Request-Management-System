package com.visionroot.servicerequest.auth;

import jakarta.validation.constraints.NotBlank;

record ResetLinkRequest(@NotBlank(message = "Email is required") String email) {
}
