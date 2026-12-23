package com.visionroot.servicerequest.user;

/** A partial update: a missing field is left unchanged. */
record UserUpdate(Role role, Boolean active) {

    boolean isEmpty() {
        return role == null && active == null;
    }

    /** Whether applying this to an active admin would leave them without admin access. */
    boolean removesAdminAccess() {
        return role == Role.USER || Boolean.FALSE.equals(active);
    }
}
