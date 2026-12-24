package com.visionroot.servicerequest.mail;

import java.time.Duration;
import java.time.InstantSource;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Sends emails in the background, and only after the change they report was saved. A mail server that is slow or
 * down therefore never blocks or undoes someone's work. An email that fails is stored and tried again.
 */
@Component
@EnableConfigurationProperties(MailProperties.class)
class Mailer {

    /** How long to wait after each failure. After the last one, the email is given up. */
    static final List<Duration> WAITS = List.of(Duration.ofMinutes(1), Duration.ofMinutes(5),
            Duration.ofMinutes(30), Duration.ofHours(2), Duration.ofHours(12));

    private static final Logger log = LoggerFactory.getLogger(Mailer.class);

    private final JavaMailSender sender;
    private final MailProperties properties;
    private final PendingEmailRepository pending;
    private final TransactionTemplate transaction;
    private final InstantSource clock;

    Mailer(JavaMailSender sender, MailProperties properties, PendingEmailRepository pending,
            TransactionTemplate transaction, InstantSource clock) {
        this.sender = sender;
        this.properties = properties;
        this.pending = pending;
        this.transaction = transaction;
        this.clock = clock;
    }

    @Async
    @TransactionalEventListener
    public void send(Email email) {
        try {
            deliver(email);
        } catch (MailException ex) {
            // The text is left out of the log, because it can contain a reset link.
            if (email.isSecret()) {
                log.error("Could not send the email \"{}\"", email.subject(), ex);
                return;
            }
            log.warn("Could not send the email \"{}\". It will be tried again", email.subject(), ex);
            pending.save(new PendingEmail(email, clock.instant().plus(WAITS.getFirst())));
        }
    }

    /** Stops at the first failure, because the mail server is probably still down. The rest wait for the next run. */
    @Scheduled(initialDelay = 1, fixedDelay = 1, timeUnit = TimeUnit.MINUTES)
    public void sendPending() {
        while (Boolean.TRUE.equals(transaction.execute(status -> sendNextPending()))) {
            // Each email has its own transaction, so a later failure cannot make an earlier one be sent twice.
        }
    }

    /** Returns whether an email was sent. */
    private boolean sendNextPending() {
        Optional<PendingEmail> next = pending.findNextDueForUpdate(clock.instant());
        if (next.isEmpty()) {
            return false;
        }
        PendingEmail email = next.get();
        try {
            deliver(email.toEmail());
        } catch (MailException ex) {
            if (email.getFailedAttempts() >= WAITS.size()) {
                log.error("Gave up sending the email \"{}\"", email.toEmail().subject(), ex);
                pending.delete(email);
            } else {
                email.failedAgain(clock.instant().plus(WAITS.get(email.getFailedAttempts())));
            }
            return false;
        }
        pending.delete(email);
        return true;
    }

    private void deliver(Email email) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(properties.from());
        message.setTo(email.to());
        message.setSubject(email.subject());
        message.setText(email.text());
        sender.send(message);
    }
}
