package com.visionroot.servicerequest.mail;

/** Publish this as an application event to send it. See {@link Mailer}. */
public record Email(String to, String subject, String text) {
}
