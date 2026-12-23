package com.visionroot.servicerequest.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Each test creates its own user. Emails go to a mock, which is reset after each test. */
@SpringBootTest(properties = "app.mail.app-url=https://app.example.com/")
@AutoConfigureMockMvc
@Testcontainers
class PasswordResetIT {

    private static final String LINK = "https://app.example.com/reset-password#";
    private static final String NEW_PASSWORD = "battery staple";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    @MockitoBean
    private JavaMailSender mail;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private SessionService sessions;

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void linkSetsANewPasswordOnceAndEndsAllSessions() throws Exception {
        User user = createUser("reset@example.com");
        user.setTemporaryPassword(passwordEncoder.encode("temporary password"));
        users.save(user);
        String session = sessions.create(user);

        askForLink(" RESET@example.com").andExpect(status().isNoContent());
        String token = tokenFromEmail("reset@example.com");
        assertThat(jdbc.queryForList("SELECT token_hash FROM password_reset_tokens", String.class))
                .doesNotContain(token);

        confirm(token, NEW_PASSWORD).andExpect(status().isNoContent());

        User saved = users.findByEmail("reset@example.com").orElseThrow();
        assertThat(passwordEncoder.matches(NEW_PASSWORD, saved.getPasswordHash())).isTrue();
        assertThat(saved.isMustChangePassword()).isFalse();
        assertThat(sessions.findUser(session)).isEmpty();
        confirm(token, "another password").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_RESET_LINK"));
    }

    @Test
    void unknownAndDeactivatedAccountsGetTheSameResponseButNoEmail() throws Exception {
        User inactive = createUser("inactive@example.com");
        inactive.setActive(false);
        users.save(inactive);

        askForLink("unknown@example.com").andExpect(status().isNoContent());
        askForLink("inactive@example.com").andExpect(status().isNoContent());

        verify(mail, after(1000).never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void askingAgainAtOnceSendsNoSecondEmail() throws Exception {
        createUser("twice@example.com");
        askForLink("twice@example.com");
        String token = tokenFromEmail("twice@example.com");

        askForLink("twice@example.com").andExpect(status().isNoContent());

        verify(mail, after(1000).times(1)).send(any(SimpleMailMessage.class));
        confirm(token, NEW_PASSWORD).andExpect(status().isNoContent());
    }

    @Test
    void expiredLinkIsRefused() throws Exception {
        createUser("late@example.com");
        askForLink("late@example.com");
        String token = tokenFromEmail("late@example.com");
        jdbc.update("UPDATE password_reset_tokens SET expires_at = now() - interval '1 second'");

        confirm(token, NEW_PASSWORD).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_RESET_LINK"));
    }

    @Test
    void loggingTheUserOutEverywhereCancelsTheLink() throws Exception {
        User user = createUser("cancelled@example.com");
        askForLink("cancelled@example.com");
        String token = tokenFromEmail("cancelled@example.com");

        // Happens when an admin resets the password or deactivates the account.
        sessions.deleteAll(user.getId());

        confirm(token, NEW_PASSWORD).andExpect(status().isBadRequest());
    }

    @Test
    void weakPasswordKeepsTheLinkUsable() throws Exception {
        createUser("weak@example.com");
        askForLink("weak@example.com");
        String token = tokenFromEmail("weak@example.com");

        confirm(token, "short").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword").value("Password must be at least 8 characters"));
        confirm(token, NEW_PASSWORD).andExpect(status().isNoContent());
    }

    @Test
    void askingIsLimitedForUnknownEmailsToo() throws Exception {
        for (int i = 0; i < LoginRateLimiter.MAX_ATTEMPTS; i++) {
            askForLink("many@example.com").andExpect(status().isNoContent());
        }

        askForLink("many@example.com").andExpect(status().isTooManyRequests());
        verify(mail, never()).send(any(SimpleMailMessage.class));
    }

    private User createUser(String email) {
        return users.save(new User("Test User", email, passwordEncoder.encode("old password"), Role.USER));
    }

    private String tokenFromEmail(String address) {
        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, timeout(5000)).send(sent.capture());
        assertThat(sent.getValue().getTo()).containsExactly(address);
        return sent.getValue().getText().lines().filter(line -> line.startsWith(LINK)).findFirst().orElseThrow()
                .substring(LINK.length());
    }

    private ResultActions askForLink(String email) throws Exception {
        return send("/api/auth/password-reset", """
                {"email":"%s"}""".formatted(email));
    }

    private ResultActions confirm(String token, String password) throws Exception {
        return send("/api/auth/password-reset/confirm", """
                {"token":"%s","newPassword":"%s"}""".formatted(token, password));
    }

    private ResultActions send(String url, String json) throws Exception {
        return mvc.perform(post(url).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
