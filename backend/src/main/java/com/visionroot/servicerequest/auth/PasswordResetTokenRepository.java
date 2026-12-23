package com.visionroot.servicerequest.auth;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, Long> {

    @Query("select t.userId from PasswordResetToken t where t.tokenHash = :tokenHash and t.expiresAt > :now")
    Optional<Long> findUserId(String tokenHash, Instant now);

    @Modifying
    @Query("delete from PasswordResetToken t where t.userId = :userId")
    void deleteByUserId(Long userId);

    @Modifying
    @Query("delete from PasswordResetToken t where t.expiresAt <= :now")
    void deleteExpired(Instant now);
}
