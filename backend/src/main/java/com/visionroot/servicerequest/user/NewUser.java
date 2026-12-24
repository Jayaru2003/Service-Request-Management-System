package com.visionroot.servicerequest.user;

import com.visionroot.servicerequest.auth.NewPassword;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** An account created by an admin. The password is temporary: the user must replace it at the first login. */
record NewUser(
        @NotBlank(message = "Name is required")
        @Size(max = 100, message = "Name must be at most 100 characters")
        String name,

        @NotBlank(message = "Email is required")
        @Email(message = "Enter a valid email address")
        @Size(max = 254, message = "Email must be at most 254 characters")
        String email,

        @NotNull(message = "Role is required")
        Role role,

        @NewPassword
        String password) {
}
