package com.visionroot.servicerequest.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** The sender address, and the public address of the app for links in emails. */
@ConfigurationProperties("app.mail")
public record MailProperties(String from, String appUrl) {

    public String link(String path) {
        return appUrl.replaceAll("/+$", "") + path;
    }
}
