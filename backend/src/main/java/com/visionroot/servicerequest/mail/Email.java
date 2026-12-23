package com.visionroot.servicerequest.mail;

/**
 * Publish this as an application event to send it. See {@link Mailer}.
 *
 * @param isSecret for a text that must never be stored, such as a reset link. It is not tried again after a failure.
 */
public record Email(String to, String subject, String text, boolean isSecret) {

    public Email(String to, String subject, String text) {
        this(to, subject, text, false);
    }
}
