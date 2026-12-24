package com.visionroot.servicerequest.mail;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** An email that could not be sent yet. The row is deleted once it is sent or given up. */
@Entity
@Table(name = "pending_emails")
class PendingEmail {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, updatable = false)
    private String recipient;

    @Column(nullable = false, updatable = false)
    private String subject;

    @Column(nullable = false, updatable = false)
    private String text;

    @Column(nullable = false)
    private int failedAttempts = 1;

    @Column(nullable = false)
    private Instant nextAttemptAt;

    protected PendingEmail() {
        // Required by JPA
    }

    PendingEmail(Email email, Instant nextAttemptAt) {
        this.recipient = email.to();
        this.subject = email.subject();
        this.text = email.text();
        this.nextAttemptAt = nextAttemptAt;
    }

    Email toEmail() {
        return new Email(recipient, subject, text);
    }

    void failedAgain(Instant nextAttemptAt) {
        failedAttempts++;
        this.nextAttemptAt = nextAttemptAt;
    }

    int getFailedAttempts() {
        return failedAttempts;
    }
}
