package com.visionroot.servicerequest.auth;

import jakarta.validation.constraints.NotBlank;

record LoginRequest(
        @NotBlank(message = "Email is required") String email,
        @NotBlank(message = "Password is required") String password) {
}
