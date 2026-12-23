package com.visionroot.servicerequest.mail;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface PendingEmailRepository extends JpaRepository<PendingEmail, Long> {

    /** Locks the email, and skips those that another server is sending right now. */
    @Query(nativeQuery = true, value = """
            SELECT * FROM pending_emails WHERE next_attempt_at <= :now
            ORDER BY next_attempt_at, id LIMIT 1 FOR UPDATE SKIP LOCKED""")
    Optional<PendingEmail> findNextDueForUpdate(Instant now);
}
