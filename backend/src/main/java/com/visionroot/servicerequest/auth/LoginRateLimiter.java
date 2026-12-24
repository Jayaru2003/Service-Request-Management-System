package com.visionroot.servicerequest.auth;

import java.time.Duration;
import java.time.Instant;
import java.time.InstantSource;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Slows down password guessing. Attempts are counted per address and email together, so an attacker cannot lock
 * the real owner out from another address. Counts are kept in memory, which suits a single server.
 */
@Component
class LoginRateLimiter {

    static final int MAX_ATTEMPTS = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private final Map<Key, Attempts> attempts = new ConcurrentHashMap<>();
    private final InstantSource clock;

    LoginRateLimiter(InstantSource clock) {
        this.clock = clock;
    }

    /** Counts the attempt before the password is checked, so parallel requests cannot exceed the limit. */
    boolean tryAcquire(String address, String email) {
        Instant now = clock.instant();
        Attempts updated = attempts.compute(new Key(address, email), (key, current) ->
                current == null || current.isExpired(now)
                        ? new Attempts(1, now.plus(WINDOW))
                        : new Attempts(current.count() + 1, current.resetsAt()));
        return updated.count() <= MAX_ATTEMPTS;
    }

    void reset(String address, String email) {
        attempts.remove(new Key(address, email));
    }

    @Scheduled(fixedDelay = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        Instant now = clock.instant();
        attempts.values().removeIf(entry -> entry.isExpired(now));
    }

    private record Key(String address, String email) {
    }

    private record Attempts(int count, Instant resetsAt) {

        boolean isExpired(Instant now) {
            return !now.isBefore(resetsAt);
        }
    }
}
