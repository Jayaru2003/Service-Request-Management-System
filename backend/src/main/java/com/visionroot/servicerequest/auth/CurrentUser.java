package com.visionroot.servicerequest.auth;

import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;

/** The logged-in user: both the security principal and the body returned by the auth endpoints. */
public record CurrentUser(Long id, String name, String email, Role role, boolean mustChangePassword) {

    static CurrentUser from(User user) {
        return new CurrentUser(user.getId(), user.getName(), user.getEmail(), user.getRole(),
                user.isMustChangePassword());
    }
}
