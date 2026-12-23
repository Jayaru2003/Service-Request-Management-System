package com.visionroot.servicerequest.auth;

import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.mail.Email;
import com.visionroot.servicerequest.mail.MailProperties;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.InstantSource;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lets someone who can read the account's email choose a new password. */
@Service
class PasswordResetService {

    static final Duration TTL = Duration.ofMinutes(30);
    /** Stops anyone from filling a mailbox, even from many addresses. */
    static final Duration PAUSE_BETWEEN_EMAILS = Duration.ofMinutes(1);

    private final UserRepository users;
    private final PasswordResetTokenRepository tokens;
    private final SessionService sessions;
    private final PasswordEncoder passwordEncoder;
    private final MailProperties mail;
    private final ApplicationEventPublisher events;
    private final InstantSource clock;

    PasswordResetService(UserRepository users, PasswordResetTokenRepository tokens, SessionService sessions,
            PasswordEncoder passwordEncoder, MailProperties mail, ApplicationEventPublisher events,
            InstantSource clock) {
        this.users = users;
        this.tokens = tokens;
        this.sessions = sessions;
        this.passwordEncoder = passwordEncoder;
        this.mail = mail;
        this.events = events;
        this.clock = clock;
    }

    /** Runs in the background, so the response time does not reveal whether the email has an account. */
    @Async
    @Transactional
    public void sendLink(String email) {
        users.findByEmail(email)
                .map(User::getId)
                .flatMap(users::findByIdForUpdate)
                .filter(User::isActive)
                .filter(user -> !wasJustSentALink(user))
                .ifPresent(this::sendLink);
    }

    private boolean wasJustSentALink(User user) {
        Instant sentAfter = clock.instant().minus(PAUSE_BETWEEN_EMAILS);
        return tokens.findById(user.getId())
                .filter(token -> token.getExpiresAt().minus(TTL).isAfter(sentAfter))
                .isPresent();
    }

    private void sendLink(User user) {
        String token = Tokens.create();
        // Replaces the previous link, if there is one.
        tokens.save(new PasswordResetToken(user.getId(), Tokens.hash(token), clock.instant().plus(TTL)));
        // Browsers never send the part after # to a server, so the token stays out of access logs.
        events.publishEvent(new Email(user.getEmail(), "Reset your password", """
                Hello %s,

                Open this link to choose a new password. It works once, for %d minutes:

                %s

                If you did not ask for this, you can ignore this email. Your password has not changed.
                """.formatted(user.getName(), TTL.toMinutes(), mail.link("/reset-password#" + token)), true));
    }

    /** Also logs the user out everywhere. Returns their email. */
    @Transactional
    public String changePassword(ForgottenPasswordChange change) {
        String tokenHash = Tokens.hash(change.token());
        User user = tokens.findUserId(tokenHash, clock.instant())
                .flatMap(users::findByIdForUpdate)
                // Checked again under the lock, so a link cannot be used twice at the same moment.
                .filter(locked -> tokens.findUserId(tokenHash, clock.instant()).isPresent())
                .filter(User::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_LINK",
                        "This link has expired or was already used. Please ask for a new one."));
        user.setOwnPassword(passwordEncoder.encode(change.newPassword()));
        sessions.deleteAll(user.getId());
        return user.getEmail();
    }
}
