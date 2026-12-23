package com.visionroot.servicerequest.auth;

import com.visionroot.servicerequest.user.User;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.InstantSource;
import java.util.Base64;
import java.util.HexFormat;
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

    private static final int TOKEN_BYTES = 32;

    private final SessionRepository sessions;
    private final SessionProperties properties;
    private final InstantSource clock;
    private final SecureRandom random = new SecureRandom();

    SessionService(SessionRepository sessions, SessionProperties properties, InstantSource clock) {
        this.sessions = sessions;
        this.properties = properties;
        this.clock = clock;
    }

    /** Returns the raw token, which is never stored. */
    @Transactional
    public String create(User user) {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        sessions.save(new Session(hash(token), user, clock.instant().plus(properties.ttl())));
        return token;
    }

    /** Reads the user from the database each time, so role changes and deactivation apply at once. */
    @Transactional(readOnly = true)
    public Optional<CurrentUser> findUser(String token) {
        return sessions.findByTokenHash(hash(token))
                .filter(session -> session.getExpiresAt().isAfter(clock.instant()))
                .map(Session::getUser)
                .filter(User::isActive)
                .map(CurrentUser::from);
    }

    @Transactional
    public void delete(String token) {
        sessions.deleteByTokenHash(hash(token));
    }

    /** Logs the user out everywhere. */
    @Transactional
    public void deleteAll(Long userId) {
        sessions.deleteByUserId(userId);
    }

    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
    @Transactional
    public void deleteExpired() {
        sessions.deleteExpired(clock.instant());
    }

    /** A fast hash is enough here, because the token is random and cannot be guessed like a password. */
    private static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
