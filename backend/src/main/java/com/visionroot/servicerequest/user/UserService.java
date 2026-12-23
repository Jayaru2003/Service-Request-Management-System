package com.visionroot.servicerequest.user;

import com.visionroot.servicerequest.auth.SessionService;
import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.common.PageResponse;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** User management for admins. SecurityConfig restricts who can reach it. */
@Service
class UserService {

    private final UserRepository users;
    private final SessionService sessions;
    private final PasswordEncoder passwordEncoder;

    UserService(UserRepository users, SessionService sessions, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.sessions = sessions;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> list(UserQuery query) {
        return PageResponse.from(users.findAll(query.toSpecification(), query.toPageable()), UserResponse::from);
    }

    public UserResponse create(NewUser newUser) {
        String email = User.normalizeEmail(newUser.email());
        if (users.existsByEmail(email)) {
            throw emailTaken();
        }
        String passwordHash = passwordEncoder.encode(newUser.password());
        User user = new User(newUser.name().trim(), email, passwordHash, newUser.role());
        user.setTemporaryPassword(passwordHash);
        try {
            return UserResponse.from(users.saveAndFlush(user));
        } catch (DataIntegrityViolationException ex) {
            // Someone created the same email after the check above.
            throw emailTaken();
        }
    }

    @Transactional
    public void resetPassword(long id, PasswordReset reset) {
        User user = users.findByIdForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("This user was not found."));
        user.setTemporaryPassword(passwordEncoder.encode(reset.password()));
        sessions.deleteAll(id);
    }

    @Transactional
    public UserResponse update(long id, UserUpdate update) {
        if (update.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Send a role, active, or both.");
        }
        if (update.removesAdminAccess()) {
            requireAnotherActiveAdmin(id);
        }
        User user = users.findByIdForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("This user was not found."));
        if (update.role() != null) {
            user.setRole(update.role());
        }
        if (update.active() != null) {
            user.setActive(update.active());
        }
        if (!user.isActive()) {
            // Otherwise old logins would start working again if the account is reactivated.
            sessions.deleteAll(id);
        }
        // Flushes, so the response contains the new update time.
        return UserResponse.from(users.saveAndFlush(user));
    }

    private static ApiException emailTaken() {
        return ApiException.conflict("EMAIL_TAKEN", "An account with this email already exists.");
    }

    /** Locks the admins first, so two admins cannot remove each other at the same moment. */
    private void requireAnotherActiveAdmin(long id) {
        List<User> admins = users.findActiveAdminsForUpdate();
        if (admins.size() == 1 && admins.getFirst().getId() == id) {
            throw ApiException.conflict("LAST_ADMIN", "The last active admin cannot be demoted or deactivated.");
        }
    }
}
