package com.visionroot.servicerequest.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Each test registers its own email, so tests do not share login limits. */
@SpringBootTest(properties = {
        "app.seed.admin-email=admin@example.com",
        "app.seed.admin-password=admin-test-password"
})
@AutoConfigureMockMvc
@Testcontainers
class AuthIT {

    private static final String PASSWORD = "correct horse";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private SessionService sessions;

    @Test
    void registeredUserCanLogInAndReadTheirProfile() throws Exception {
        register("flow@example.com")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("flow@example.com"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        Cookie session = login("FLOW@example.com ", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(cookie().httpOnly(SessionCookie.NAME, true))
                .andExpect(cookie().sameSite(SessionCookie.NAME, "Lax"))
                .andReturn().getResponse().getCookie(SessionCookie.NAME);

        me(session).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Test User"))
                .andExpect(jsonPath("$.role").value("USER"));
    }

    @Test
    void onlyAHashOfTheTokenIsStored() throws Exception {
        Cookie session = registerAndLogin("hash@example.com");

        assertThat(jdbc.queryForList("SELECT token_hash FROM sessions", String.class))
                .isNotEmpty()
                .doesNotContain(session.getValue());
    }

    @Test
    void roleSentAtRegistrationIsIgnored() throws Exception {
        send(post("/api/auth/register"), """
                {"name":"Sneaky","email":"sneaky@example.com","password":"%s","role":"ADMIN"}""".formatted(PASSWORD))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("USER"));

        assertThat(jdbc.queryForObject("SELECT role FROM users WHERE email = 'sneaky@example.com'", String.class))
                .isEqualTo("USER");
    }

    @Test
    void duplicateEmailIsAConflictWhateverItsCase() throws Exception {
        register("twice@example.com").andExpect(status().isCreated());

        register("TWICE@example.com")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
    }

    @Test
    void invalidRegistrationListsEveryField() throws Exception {
        send(post("/api/auth/register"), """
                {"name":" ","email":"not-an-email","password":"short"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fieldErrors.name").value("Name is required"))
                .andExpect(jsonPath("$.fieldErrors.email").value("Enter a valid email address"))
                .andExpect(jsonPath("$.fieldErrors.password").value("Password must be at least 8 characters"));
    }

    @Test
    void passwordOverTheBcryptByteLimitIsRejected() throws Exception {
        // 40 characters, but 80 bytes
        send(post("/api/auth/register"), credentials("bytes@example.com", "é".repeat(40)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").value("Password is too long"));
    }

    @Test
    void wrongPasswordAndUnknownEmailLookTheSame() throws Exception {
        register("known@example.com");

        for (String email : new String[] {"known@example.com", "unknown@example.com"}) {
            login(email, "wrong password")
                    .andExpect(status().isUnauthorized())
                    .andExpect(cookie().doesNotExist(SessionCookie.NAME))
                    .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                    .andExpect(jsonPath("$.message").value("Incorrect email or password."));
        }
    }

    @Test
    void repeatedFailuresAreBlockedEvenWithTheRightPassword() throws Exception {
        register("guess@example.com");
        for (int i = 0; i < LoginRateLimiter.MAX_ATTEMPTS; i++) {
            login("guess@example.com", "wrong password").andExpect(status().isUnauthorized());
        }

        login("guess@example.com", PASSWORD)
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("TOO_MANY_ATTEMPTS"));
    }

    @Test
    void oldCookieStopsWorkingAfterLogout() throws Exception {
        Cookie session = registerAndLogin("logout@example.com");
        me(session).andExpect(status().isOk());

        send(post("/api/auth/logout").cookie(session), "")
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge(SessionCookie.NAME, 0));

        me(session).andExpect(status().isUnauthorized());
    }

    @Test
    void logoutWithoutASessionSucceeds() throws Exception {
        send(post("/api/auth/logout"), "").andExpect(status().isNoContent());
    }

    @Test
    void expiredSessionIsRejectedAndCleanedUp() throws Exception {
        Cookie session = registerAndLogin("expired@example.com");
        Cookie other = registerAndLogin("not-expired@example.com");
        jdbc.update("""
                UPDATE sessions SET expires_at = now() - interval '1 second'
                WHERE user_id = (SELECT id FROM users WHERE email = 'expired@example.com')""");

        me(session).andExpect(status().isUnauthorized());

        sessions.deleteExpired();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM sessions WHERE expires_at < now()", Integer.class))
                .isZero();
        me(other).andExpect(status().isOk());
    }

    @Test
    void deactivatedUserLosesAccessImmediately() throws Exception {
        Cookie session = registerAndLogin("disabled@example.com");
        jdbc.update("UPDATE users SET active = false WHERE email = 'disabled@example.com'");

        me(session).andExpect(status().isUnauthorized());
        login("disabled@example.com", PASSWORD)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_DISABLED"));
    }

    @Test
    void privateEndpointsNeedALogin() throws Exception {
        mvc.perform(get("/api/auth/me").accept(MediaType.TEXT_HTML))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"))
                .andExpect(jsonPath("$.path").value("/api/auth/me"));
        me(new Cookie(SessionCookie.NAME, "made-up")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/requests")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminEndpointsRejectNormalUsers() throws Exception {
        mvc.perform(get("/api/users/1/anything")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users/1/anything").cookie(registerAndLogin("normal@example.com")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        // The admin gets past the role check, and this URL does not exist.
        Cookie admin = login("admin@example.com", "admin-test-password")
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andReturn().getResponse().getCookie(SessionCookie.NAME);
        mvc.perform(get("/api/users/1/anything").cookie(admin)).andExpect(status().isNotFound());
    }

    @Test
    void changesWithoutTheCsrfHeaderAreRejected() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(credentials("admin@example.com", "admin-test-password")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INVALID_CSRF_TOKEN"))
                // The client can retry with the token it receives here.
                .andExpect(cookie().exists("XSRF-TOKEN"));
    }

    private ResultActions register(String email) throws Exception {
        return send(post("/api/auth/register"), credentials(email, PASSWORD));
    }

    private ResultActions login(String email, String password) throws Exception {
        return send(post("/api/auth/login"), credentials(email, password));
    }

    private Cookie registerAndLogin(String email) throws Exception {
        register(email).andExpect(status().isCreated());
        return login(email, PASSWORD).andExpect(status().isOk())
                .andReturn().getResponse().getCookie(SessionCookie.NAME);
    }

    private ResultActions me(Cookie session) throws Exception {
        return mvc.perform(get("/api/auth/me").cookie(session));
    }

    /** Sends the CSRF cookie and header the way the browser client does. */
    private ResultActions send(MockHttpServletRequestBuilder request, String json) throws Exception {
        return mvc.perform(request
                .cookie(new Cookie("XSRF-TOKEN", "test-token"))
                .header("X-XSRF-TOKEN", "test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    private static String credentials(String email, String password) {
        return """
                {"name":"Test User","email":"%s","password":"%s"}""".formatted(email, password);
    }
}
