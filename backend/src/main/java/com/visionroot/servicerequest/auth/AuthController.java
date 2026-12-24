package com.visionroot.servicerequest.auth;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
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

    @PostMapping("/login")
    @Operation(summary = "Log in", description = "Sets the session cookie.")
    ResponseEntity<CurrentUser> login(@Valid @RequestBody LoginRequest body, HttpServletRequest request) {
        return loggedIn(auth.login(body, request.getRemoteAddr()));
    }

    @PostMapping("/password")
    @Operation(summary = "Change your own password",
            description = "Ends every session of the user and sets a new session cookie.")
    ResponseEntity<CurrentUser> changePassword(@Valid @RequestBody PasswordChange body,
            @AuthenticationPrincipal CurrentUser user, HttpServletRequest request) {
        return loggedIn(auth.changePassword(user.id(), body, request.getRemoteAddr()));
    }

    @PostMapping("/password-reset")
    @Operation(summary = "Ask for a password reset link",
            description = "Emails a link. The response is the same when the email has no account.")
    ResponseEntity<Void> sendResetLink(@Valid @RequestBody ResetLinkRequest body, HttpServletRequest request) {
        auth.sendResetLink(body, request.getRemoteAddr());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/password-reset/confirm")
    @Operation(summary = "Choose a new password with a reset link", description = "Ends every session of the user.")
    ResponseEntity<Void> changeForgottenPassword(@Valid @RequestBody ForgottenPasswordChange body,
            HttpServletRequest request) {
        auth.changeForgottenPassword(body, request.getRemoteAddr());
        return ResponseEntity.noContent().build();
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

    private ResponseEntity<CurrentUser> loggedIn(AuthService.Login login) {
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.create(login.token()))
                .body(login.user());
    }
}
