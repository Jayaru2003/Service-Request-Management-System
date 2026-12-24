package com.visionroot.servicerequest.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.time.Duration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** What happens to emails while the mail server is down. */
@SpringBootTest
@Testcontainers
class MailerIT {

    private static final Email EMAIL = new Email("alice@example.com", "Subject", "Text");

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    @MockitoBean
    private JavaMailSender sender;

    @Autowired
    private Mailer mailer;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM pending_emails");
    }

    @Test
    void aFailedEmailIsSentOnceTheServerIsBack() {
        failToSend(EMAIL);

        mailer.sendPending(); // Too early
        verify(sender, times(1)).send(any(SimpleMailMessage.class));

        doNothing().when(sender).send(any(SimpleMailMessage.class));
        makeDue();
        mailer.sendPending();
        mailer.sendPending();

        verify(sender, times(2)).send(any(SimpleMailMessage.class));
        assertThat(waiting()).isZero();
    }

    @Test
    void waitsLongerAfterEachFailureAndGivesUpInTheEnd() {
        failToSend(EMAIL);

        for (int failures = 2; failures <= Mailer.WAITS.size(); failures++) {
            makeDue();
            mailer.sendPending();
            assertThat(jdbc.queryForObject("SELECT failed_attempts FROM pending_emails", Integer.class))
                    .isEqualTo(failures);
            assertThat(jdbc.queryForObject(
                    "SELECT extract(epoch FROM next_attempt_at - now()) FROM pending_emails", Double.class))
                    .isBetween(Mailer.WAITS.get(failures - 1).toSeconds() - 30.0,
                            Mailer.WAITS.get(failures - 1).toSeconds() + 30.0);
        }
        makeDue();
        mailer.sendPending();

        assertThat(waiting()).isZero();
    }

    @Test
    void aRunStopsAtTheFirstFailure() {
        failToSend(EMAIL);
        jdbc.update("INSERT INTO pending_emails (recipient, subject, text, failed_attempts, next_attempt_at) "
                + "SELECT recipient, subject, text, 1, next_attempt_at FROM pending_emails");
        makeDue();

        mailer.sendPending();

        verify(sender, times(2)).send(any(SimpleMailMessage.class));
        assertThat(waiting()).isEqualTo(2);
    }

    @Test
    void aSecretIsNeverStored() {
        doThrow(new MailSendException("down")).when(sender).send(any(SimpleMailMessage.class));

        mailer.send(new Email("alice@example.com", "Reset", "https://example.com/#token", true));

        verify(sender, after(1000).times(1)).send(any(SimpleMailMessage.class));
        assertThat(waiting()).isZero();
    }

    private void failToSend(Email email) {
        doThrow(new MailSendException("down")).when(sender).send(any(SimpleMailMessage.class));
        mailer.send(email); // In the background
        await().atMost(Duration.ofSeconds(5)).until(() -> waiting() == 1);
    }

    private void makeDue() {
        jdbc.update("UPDATE pending_emails SET next_attempt_at = now() - interval '1 minute'");
    }

    private int waiting() {
        return jdbc.queryForObject("SELECT count(*) FROM pending_emails", Integer.class);
    }
}
