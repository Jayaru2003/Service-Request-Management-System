package com.visionroot.servicerequest.auth;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface SessionRepository extends JpaRepository<Session, Long> {

    /** Loads the user in the same query, because every authenticated request needs both. */
    @EntityGraph(attributePaths = "user")
    Optional<Session> findByTokenHash(String tokenHash);

    @Modifying
    @Query("delete from Session s where s.tokenHash = :tokenHash")
    void deleteByTokenHash(String tokenHash);

    @Modifying
    @Query("delete from Session s where s.user.id = :userId")
    void deleteByUserId(Long userId);

    @Modifying
    @Query("delete from Session s where s.expiresAt <= :now")
    int deleteExpired(Instant now);
}
