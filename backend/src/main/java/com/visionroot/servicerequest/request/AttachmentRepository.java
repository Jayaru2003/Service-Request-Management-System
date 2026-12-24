package com.visionroot.servicerequest.request;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface AttachmentRepository extends JpaRepository<Attachment, Long> {

    /** Oldest first. Leaves the content in the database, because a list does not need it. */
    @Query("""
            select new com.visionroot.servicerequest.request.AttachmentResponse(
                a.id, a.name, a.contentType, a.size, a.createdAt)
            from Attachment a where a.request.id = :requestId order by a.id""")
    List<AttachmentResponse> list(long requestId);

    long countByRequestId(long requestId);

    Optional<Attachment> findByIdAndRequestId(long id, long requestId);

    /** Without loading the content. */
    @Query("select a.name from Attachment a where a.id = :id and a.request.id = :requestId")
    Optional<String> findName(long id, long requestId);

    @Modifying
    @Query("delete from Attachment a where a.id = :id and a.request.id = :requestId")
    void delete(long id, long requestId);
}
