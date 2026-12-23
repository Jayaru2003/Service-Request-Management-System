package com.visionroot.servicerequest.user;

import java.time.Instant;

record UserResponse(
        Long id, String name, String email, Role role, boolean active, Instant createdAt, Instant updatedAt) {

    static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole(), user.isActive(),
                user.getCreatedAt(), user.getUpdatedAt());
    }
}
