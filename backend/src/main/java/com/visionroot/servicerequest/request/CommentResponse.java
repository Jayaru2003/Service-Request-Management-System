package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.user.User;
import java.time.Instant;

/** Shows the author by name only, because owners see this too. Anyone but the owner is an admin. */
record CommentResponse(Long id, String author, boolean byOwner, String text, Instant createdAt) {

    static CommentResponse from(Comment comment) {
        User author = comment.getAuthor();
        return new CommentResponse(comment.getId(), author.getName(),
                author.getId().equals(comment.getRequest().getUser().getId()), comment.getText(),
                comment.getCreatedAt());
    }
}
