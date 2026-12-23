package com.visionroot.servicerequest.user;

import com.visionroot.servicerequest.auth.NewPassword;

/** A new temporary password for someone who forgot theirs. */
record PasswordReset(@NewPassword String password) {
}
