package com.visionroot.servicerequest.request;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ServiceRequestRepository
        extends JpaRepository<ServiceRequest, Long>, JpaSpecificationExecutor<ServiceRequest> {

    /** Loads the owners in the same query, instead of one query per request. */
    @Override
    @EntityGraph(attributePaths = "user")
    Page<ServiceRequest> findAll(Specification<ServiceRequest> specification, Pageable pageable);
}
