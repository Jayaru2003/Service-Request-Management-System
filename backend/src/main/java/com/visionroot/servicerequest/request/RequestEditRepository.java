package com.visionroot.servicerequest.request;

import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface RequestEditRepository extends JpaRepository<RequestEdit, Long> {

    /** Oldest first, with the people who made the changes loaded in the same query. */
    @EntityGraph(attributePaths = "changedBy")
    List<RequestEdit> findByRequestIdOrderById(Long requestId);
}
