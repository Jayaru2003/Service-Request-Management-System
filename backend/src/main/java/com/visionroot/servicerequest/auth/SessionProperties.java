package com.visionroot.servicerequest.auth;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app.session")
record SessionProperties(Duration ttl, boolean secureCookie) {
}
