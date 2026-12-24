package com.visionroot.servicerequest.auth;

import jakarta.validation.constraints.NotBlank;

record PasswordChange(
        @NotBlank(message = "Current password is required") String currentPassword,
        @NewPassword String newPassword) {
}
