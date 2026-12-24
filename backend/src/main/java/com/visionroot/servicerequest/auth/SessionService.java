package com.visionroot.servicerequest.auth;

import com.visionroot.servicerequest.user.User;
import java.time.InstantSource;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Server-side sessions. Deleting the row on logout makes the cookie useless immediately. */
@Service
@EnableConfigurationProperties(SessionProperties.class)
public class SessionService {

    private final SessionRepository sessions;
    private final PasswordResetTokenRepository resetTokens;
    private final SessionProperties properties;
    private final InstantSource clock;

    SessionService(SessionRepository sessions, PasswordResetTokenRepository resetTokens,
            SessionProperties properties, InstantSource clock) {
        this.sessions = sessions;
        this.resetTokens = resetTokens;
        this.properties = properties;
        this.clock = clock;
    }

    /** Returns the raw token, which is never stored. */
    @Transactional
    public String create(User user) {
        String token = Tokens.create();
        sessions.save(new Session(Tokens.hash(token), user, clock.instant().plus(properties.ttl())));
        return token;
    }

    /** Reads the user from the database each time, so role changes and deactivation apply at once. */
    @Transactional(readOnly = true)
    public Optional<CurrentUser> findUser(String token) {
        return sessions.findByTokenHash(Tokens.hash(token))
                .filter(session -> session.getExpiresAt().isAfter(clock.instant()))
                .map(Session::getUser)
                .filter(User::isActive)
                .map(CurrentUser::from);
    }

    @Transactional
    public void delete(String token) {
        sessions.deleteByTokenHash(Tokens.hash(token));
    }

    /** Logs the user out everywhere, and cancels a reset link that was not used yet. */
    @Transactional
    public void deleteAll(Long userId) {
        sessions.deleteByUserId(userId);
        resetTokens.deleteByUserId(userId);
    }

    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
    @Transactional
    public void deleteExpired() {
        sessions.deleteExpired(clock.instant());
        resetTokens.deleteExpired(clock.instant());
    }
}
