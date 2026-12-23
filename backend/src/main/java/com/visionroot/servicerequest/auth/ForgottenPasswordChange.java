package com.visionroot.servicerequest.auth;

import jakarta.validation.constraints.NotBlank;

record ForgottenPasswordChange(
        @NotBlank(message = "Token is required") String token,
        @NewPassword String newPassword) {
}
