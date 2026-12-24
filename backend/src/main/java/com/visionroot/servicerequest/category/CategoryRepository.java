package com.visionroot.servicerequest.category;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface CategoryRepository extends JpaRepository<Category, String> {

    @Query("select c from Category c order by lower(c.name)")
    List<Category> findAllByName();

    boolean existsByCodeAndActiveTrue(String code);

    @Query(value = "SELECT 'CATEGORY_' || nextval('category_codes')", nativeQuery = true)
    String nextCode();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Category c where c.code = :code")
    Optional<Category> findByCodeForUpdate(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Category c where c.active order by c.code")
    List<Category> findActiveForUpdate();
}
