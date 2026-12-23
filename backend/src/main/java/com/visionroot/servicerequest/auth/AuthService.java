package com.visionroot.servicerequest.auth;

import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
class AuthService {

    private final UserRepository users;
    private final SessionService sessions;
    private final PasswordEncoder passwordEncoder;
    private final LoginRateLimiter rateLimiter;
    private final String unknownUserHash;

    AuthService(UserRepository users, SessionService sessions, PasswordEncoder passwordEncoder,
            LoginRateLimiter rateLimiter) {
        this.users = users;
        this.sessions = sessions;
        this.passwordEncoder = passwordEncoder;
        this.rateLimiter = rateLimiter;
        this.unknownUserHash = passwordEncoder.encode("no user has this password");
    }

    CurrentUser register(RegisterRequest request) {
        String email = User.normalizeEmail(request.email());
        if (users.existsByEmail(email)) {
            throw emailTaken();
        }
        String passwordHash = passwordEncoder.encode(request.password());
        try {
            return CurrentUser.from(users.save(new User(request.name().trim(), email, passwordHash, Role.USER)));
        } catch (DataIntegrityViolationException ex) {
            // Someone registered the same email after the check above.
            throw emailTaken();
        }
    }

    Login login(LoginRequest request, String address) {
        String email = User.normalizeEmail(request.email());
        if (!rateLimiter.tryAcquire(address, email)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS",
                    "Too many login attempts. Please try again in 15 minutes.");
        }

        User user = users.findByEmail(email).orElse(null);
        // Always check a hash, so the response time does not reveal whether the email is registered.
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

    private static ApiException emailTaken() {
        return ApiException.conflict("EMAIL_TAKEN", "An account with this email already exists.");
    }

    record Login(CurrentUser user, String token) {
    }
}
