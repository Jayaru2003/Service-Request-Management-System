package com.visionroot.servicerequest.auth;

import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AuthService {

    private final UserRepository users;
    private final SessionService sessions;
    private final PasswordResetService passwordResets;
    private final PasswordEncoder passwordEncoder;
    private final LoginRateLimiter rateLimiter;
    private final String unknownUserHash;

    AuthService(UserRepository users, SessionService sessions, PasswordResetService passwordResets,
            PasswordEncoder passwordEncoder, LoginRateLimiter rateLimiter) {
        this.users = users;
        this.sessions = sessions;
        this.passwordResets = passwordResets;
        this.passwordEncoder = passwordEncoder;
        this.rateLimiter = rateLimiter;
        this.unknownUserHash = passwordEncoder.encode("no user has this password");
    }

    Login login(LoginRequest request, String address) {
        String email = User.normalizeEmail(request.email());
        requireAttemptsLeft(address, email);

        User user = users.findByEmail(email).orElse(null);
        // Always check a hash, so the response time does not reveal whether the email has an account.
        boolean passwordMatches = passwordEncoder.matches(request.password(),
                user == null ? unknownUserHash : user.getPasswordHash());
        if (user == null || !passwordMatches) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Incorrect email or password.");
        }
        rateLimiter.reset(address, email);
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "This account has been deactivated.");
        }
        return new Login(CurrentUser.from(user), sessions.create(user));
    }

    /** Also logs the user out everywhere else, in case someone else knew the old password. */
    @Transactional
    public Login changePassword(Long userId, PasswordChange change, String address) {
        User user = users.findByIdForUpdate(userId)
                .orElseThrow(() -> ApiException.notFound("This user was not found."));
        // Otherwise someone at an unlocked computer could keep guessing.
        requireAttemptsLeft(address, user.getEmail());
        if (!passwordEncoder.matches(change.currentPassword(), user.getPasswordHash())) {
            // Not 401, because the session itself is still valid.
            throw new ApiException(HttpStatus.BAD_REQUEST, "INCORRECT_PASSWORD",
                    "Your current password is incorrect.");
        }
        rateLimiter.reset(address, user.getEmail());
        if (change.newPassword().equals(change.currentPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_UNCHANGED",
                    "Choose a password that is different from the current one.");
        }
        user.setOwnPassword(passwordEncoder.encode(change.newPassword()));
        sessions.deleteAll(userId);
        return new Login(CurrentUser.from(user), sessions.create(user));
    }

    void sendResetLink(ResetLinkRequest request, String address) {
        String email = User.normalizeEmail(request.email());
        // Counted separately from logins, and for unknown emails too.
        requireAttemptsLeft(address, "reset:" + email);
        passwordResets.sendLink(email);
    }

    void changeForgottenPassword(ForgottenPasswordChange change, String address) {
        // Someone who forgot their password has often used up their login attempts.
        rateLimiter.reset(address, passwordResets.changePassword(change));
    }

    private void requireAttemptsLeft(String address, String email) {
        if (!rateLimiter.tryAcquire(address, email)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS",
                    "Too many attempts. Please try again in 15 minutes.");
        }
    }

    record Login(CurrentUser user, String token) {
    }
}
