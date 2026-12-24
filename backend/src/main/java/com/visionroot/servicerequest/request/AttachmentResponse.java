package com.visionroot.servicerequest.request;

import java.time.Instant;

/** Describes a file without its content. */
record AttachmentResponse(Long id, String name, String contentType, long size, Instant createdAt) {

    static AttachmentResponse from(Attachment attachment) {
        return new AttachmentResponse(attachment.getId(), attachment.getName(), attachment.getContentType(),
                attachment.getSize(), attachment.getCreatedAt());
    }
}
