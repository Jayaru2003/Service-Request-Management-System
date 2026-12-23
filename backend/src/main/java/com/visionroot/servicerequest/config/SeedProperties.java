package com.visionroot.servicerequest.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Accounts created at startup. A blank password skips that account. */
@ConfigurationProperties("app.seed")
record SeedProperties(String adminEmail, String adminPassword, String demoEmail, String demoPassword) {
}
