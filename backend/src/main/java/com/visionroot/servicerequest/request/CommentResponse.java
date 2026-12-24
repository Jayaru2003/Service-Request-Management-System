package com.visionroot.servicerequest.request;

import java.time.Instant;

/** Shows the author by name only, because owners see this too. */
record CommentResponse(Long id, String author, String text, Instant createdAt) {

    static CommentResponse from(Comment comment) {
        return new CommentResponse(comment.getId(), comment.getAuthor().getName(), comment.getText(),
                comment.getCreatedAt());
    }
}
