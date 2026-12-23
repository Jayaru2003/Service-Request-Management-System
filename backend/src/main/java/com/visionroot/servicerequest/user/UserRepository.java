package com.visionroot.servicerequest.user;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Emails passed to these methods must be in {@link User#normalizeEmail} form. */
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);
}
