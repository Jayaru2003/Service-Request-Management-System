package com.visionroot.servicerequest.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class LoginRateLimiterTest {

    private Instant now = Instant.parse("2026-01-01T10:00:00Z");
    private final LoginRateLimiter limiter = new LoginRateLimiter(() -> now);

    @Test
    void blocksAfterTheLimitUntilTheWindowEnds() {
        useAllAttempts("1.1.1.1", "a@example.com");
        assertThat(limiter.tryAcquire("1.1.1.1", "a@example.com")).isFalse();

        now = now.plus(LoginRateLimiter.WINDOW).minusSeconds(1);
        assertThat(limiter.tryAcquire("1.1.1.1", "a@example.com")).isFalse();

        now = now.plusSeconds(1);
        assertThat(limiter.tryAcquire("1.1.1.1", "a@example.com")).isTrue();
    }

    @Test
    void otherEmailsAndAddressesAreNotAffected() {
        useAllAttempts("1.1.1.1", "a@example.com");

        assertThat(limiter.tryAcquire("1.1.1.1", "b@example.com")).isTrue();
        assertThat(limiter.tryAcquire("2.2.2.2", "a@example.com")).isTrue();
    }

    @Test
    void successfulLoginClearsTheCount() {
        useAllAttempts("1.1.1.1", "a@example.com");
        limiter.reset("1.1.1.1", "a@example.com");

        assertThat(limiter.tryAcquire("1.1.1.1", "a@example.com")).isTrue();
    }

    @Test
    void cleanupKeepsActiveBlocks() {
        useAllAttempts("1.1.1.1", "a@example.com");
        limiter.removeExpired();

        assertThat(limiter.tryAcquire("1.1.1.1", "a@example.com")).isFalse();
    }

    private void useAllAttempts(String address, String email) {
        for (int i = 0; i < LoginRateLimiter.MAX_ATTEMPTS; i++) {
            assertThat(limiter.tryAcquire(address, email)).isTrue();
        }
    }
}
