package com.visionroot.servicerequest.auth;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication")
class AuthController {

    private final AuthService auth;
    private final SessionService sessions;
    private final SessionCookie cookie;

    AuthController(AuthService auth, SessionService sessions, SessionCookie cookie) {
        this.auth = auth;
        this.sessions = sessions;
        this.cookie = cookie;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register a user", description = "Does not log in. The role is always USER.")
    CurrentUser register(@Valid @RequestBody RegisterRequest request) {
        return auth.register(request);
    }

    @PostMapping("/login")
    @Operation(summary = "Log in", description = "Sets the session cookie.")
    ResponseEntity<CurrentUser> login(@Valid @RequestBody LoginRequest body, HttpServletRequest request) {
        AuthService.Login login = auth.login(body, request.getRemoteAddr());
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.create(login.token()))
                .body(login.user());
    }

    @PostMapping("/logout")
    @Operation(summary = "Log out", description = "Deletes the session. Also succeeds when already logged out.")
    ResponseEntity<Void> logout(HttpServletRequest request) {
        cookie.read(request).ifPresent(sessions::delete);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookie.clear())
                .build();
    }

    @GetMapping("/me")
    @Operation(summary = "Get the logged-in user")
    CurrentUser me(@AuthenticationPrincipal CurrentUser user) {
        return user;
    }
}
