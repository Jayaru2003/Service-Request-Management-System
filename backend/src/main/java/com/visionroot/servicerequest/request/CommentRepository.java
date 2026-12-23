package com.visionroot.servicerequest.request;

import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface CommentRepository extends JpaRepository<Comment, Long> {

    /** Oldest first, with the authors loaded in the same query. */
    @EntityGraph(attributePaths = "author")
    List<Comment> findByRequestIdOrderById(Long requestId);
}
