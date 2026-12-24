package com.visionroot.servicerequest.request;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ServiceRequestRepository
        extends JpaRepository<ServiceRequest, Long>, JpaSpecificationExecutor<ServiceRequest> {

    /** Loads the owners in the same query, instead of one query per request. */
    @Override
    @EntityGraph(attributePaths = "user")
    Page<ServiceRequest> findAll(Specification<ServiceRequest> specification, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = "user")
    List<ServiceRequest> findAll(Specification<ServiceRequest> specification, Sort sort);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ServiceRequest r where r.id = :id")
    Optional<ServiceRequest> findByIdForUpdate(long id);
}
