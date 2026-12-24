package com.visionroot.servicerequest.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.visionroot.servicerequest.auth.SessionService;
import com.visionroot.servicerequest.common.ApiException;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Starts each test with one admin and one user. AuthIT covers logging in. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class UserIT {

    private static final String DEMOTE = "{\"role\":\"USER\"}";
    private static final String DEACTIVATE = "{\"active\":false}";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private UserService service;

    @Autowired
    private SessionService sessions;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbc;

    private User admin;
    private User alice;

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM service_requests"); // The local .env may seed a demo user with requests
        jdbc.update("DELETE FROM users");
        admin = create("Main Admin", "admin@example.com", Role.ADMIN);
        alice = create("alice", "alice@example.com", Role.USER);
    }

    // Access

    @Test
    void onlyAdminsGetIn() throws Exception {
        mvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users").with(user("alice").roles("USER"))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(patch("/api/users/" + alice.getId()).with(user("alice").roles("USER")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());
        assertThat(reload(alice).getRole()).isEqualTo(Role.USER);
    }

    // List

    @Test
    void listIsSortedByNameWithoutPasswordHashes() throws Exception {
        create("Bob", "bob@example.com", Role.USER);

        list("").andExpect(jsonPath("$.items[*].name", contains("alice", "Bob", "Main Admin")))
                .andExpect(jsonPath("$.items[0].email").value("alice@example.com"))
                .andExpect(jsonPath("$.items[0].role").value("USER"))
                .andExpect(jsonPath("$.items[0].active").value(true))
                .andExpect(jsonPath("$.items[0].createdAt").isNotEmpty())
                .andExpect(jsonPath("$.items[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.totalItems").value(3));
        list("?limit=2&page=2").andExpect(jsonPath("$.items[*].name", contains("Main Admin")))
                .andExpect(jsonPath("$.totalPages").value(2));
    }

    @Test
    void searchAndFiltersNarrowTheList() throws Exception {
        User gone = create("Carol", "carol@other.org", Role.USER);
        change(gone, DEACTIVATE).andExpect(status().isOk());

        list("?search=OTHER.org").andExpect(jsonPath("$.items[*].name", contains("Carol")));
        list("?search=main").andExpect(jsonPath("$.items[*].name", contains("Main Admin")));
        list("?role=ADMIN").andExpect(jsonPath("$.items[*].name", contains("Main Admin")));
        list("?active=false").andExpect(jsonPath("$.items[*].name", contains("Carol")));
        list("?role=USER&active=true").andExpect(jsonPath("$.items[*].name", contains("alice")));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "page=0 | page | Page must be at least 1",
            "limit=101 | limit | Limit must be at most 100",
            "role=BOSS | role | Must be one of: USER, ADMIN",
            "active=maybe | active | Invalid value"})
    void badListParametersAreRejected(String parameter, String field, String message) throws Exception {
        mvc.perform(get("/api/users?" + parameter).with(user("admin").roles("ADMIN")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors." + field).value(message));
    }

    // Create and reset

    @Test
    void createdUserGetsATemporaryPassword() throws Exception {
        create("""
                {"name":" Dana ","email":"Dana@Example.com","role":"USER","password":"temporary-1"}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Dana"))
                .andExpect(jsonPath("$.email").value("dana@example.com"))
                .andExpect(jsonPath("$.role").value("USER"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        User dana = users.findByEmail("dana@example.com").orElseThrow();
        assertThat(dana.isMustChangePassword()).isTrue();
        assertThat(passwordEncoder.matches("temporary-1", dana.getPasswordHash())).isTrue();
    }

    @Test
    void invalidNewUsersAreRejected() throws Exception {
        create("""
                {"name":" ","email":"not-an-email","password":"short"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").value("Name is required"))
                .andExpect(jsonPath("$.fieldErrors.email").value("Enter a valid email address"))
                .andExpect(jsonPath("$.fieldErrors.role").value("Role is required"))
                .andExpect(jsonPath("$.fieldErrors.password").value("Password must be at least 8 characters"));
        create("""
                {"name":"Other","email":"ALICE@example.com","role":"USER","password":"temporary-1"}""")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
    }

    @Test
    void passwordResetLogsTheUserOutAndIsTemporary() throws Exception {
        String token = sessions.create(alice);

        reset(alice.getId(), "temporary-2").andExpect(status().isNoContent());

        assertThat(sessions.findUser(token)).isEmpty();
        assertThat(reload(alice).isMustChangePassword()).isTrue();
        assertThat(passwordEncoder.matches("temporary-2", reload(alice).getPasswordHash())).isTrue();
        reset(alice.getId(), "short").andExpect(status().isBadRequest());
        reset(999999, "temporary-2").andExpect(status().isNotFound());
    }

    @Test
    void usersCannotCreateAccountsOrResetPasswords() throws Exception {
        mvc.perform(post("/api/users").with(user("alice").roles("USER")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mvc.perform(put("/api/users/" + admin.getId() + "/password").with(user("alice").roles("USER")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"temporary-2\"}"))
                .andExpect(status().isForbidden());
    }

    // Update

    @Test
    void fieldsLeftOutStayTheSame() throws Exception {
        change(alice, "{\"role\":\"ADMIN\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.active").value(true));
        change(alice, DEACTIVATE).andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.active").value(false));
    }

    @Test
    void deactivationEndsEverySessionForGood() throws Exception {
        String aliceToken = sessions.create(alice);
        String adminToken = sessions.create(admin);

        change(alice, DEACTIVATE).andExpect(status().isOk());
        assertThat(sessions.findUser(aliceToken)).isEmpty();

        change(alice, "{\"active\":true}").andExpect(status().isOk());
        assertThat(sessions.findUser(aliceToken)).isEmpty();
        assertThat(sessions.findUser(adminToken)).isPresent();
    }

    @Test
    void roleChangeAppliesToAnExistingSession() throws Exception {
        String token = sessions.create(alice);

        change(alice, "{\"role\":\"ADMIN\"}").andExpect(status().isOk());

        assertThat(sessions.findUser(token).orElseThrow().role()).isEqualTo(Role.ADMIN);
    }

    @Test
    void invalidUpdatesAreRejected() throws Exception {
        change(alice, "{}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        change(alice, "{\"role\":\"BOSS\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.role").value("Must be one of: USER, ADMIN"));
        for (String id : new String[] {"999999", "abc"}) {
            mvc.perform(patch("/api/users/" + id).with(user("admin").roles("ADMIN")).with(csrf())
                            .contentType(MediaType.APPLICATION_JSON).content(DEACTIVATE))
                    .andExpect(status().is(id.equals("abc") ? 400 : 404));
        }
    }

    // Last admin

    @ParameterizedTest
    @ValueSource(strings = {DEMOTE, DEACTIVATE})
    void lastActiveAdminCannotBeRemoved(String update) throws Exception {
        User inactive = create("Old Admin", "old@example.com", Role.ADMIN);
        change(inactive, DEACTIVATE).andExpect(status().isOk());

        change(admin, update).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LAST_ADMIN"));
        assertThat(reload(admin)).returns(Role.ADMIN, User::getRole).returns(true, User::isActive);
        // Other people can still be changed.
        change(inactive, DEMOTE).andExpect(status().isOk());
    }

    @Test
    void adminCanBeRemovedWhileAnotherIsActive() throws Exception {
        create("Second Admin", "second@example.com", Role.ADMIN);

        change(admin, DEMOTE).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("USER"));
    }

    @RepeatedTest(5)
    void twoAdminsRemovedAtTheSameMomentLeaveOne() {
        User second = create("Second Admin", "second@example.com", Role.ADMIN);

        List<CompletableFuture<Boolean>> attempts = Stream.of(admin, second)
                .map(target -> CompletableFuture.supplyAsync(() -> demote(target))).toList();

        assertThat(attempts.stream().map(CompletableFuture::join)).containsExactlyInAnyOrder(true, false);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE role = 'ADMIN' AND active", Integer.class))
                .isEqualTo(1);
    }

    private boolean demote(User target) {
        try {
            service.update(target.getId(), new UserUpdate(Role.USER, null));
            return true;
        } catch (ApiException ex) {
            assertThat(ex.getCode()).isEqualTo("LAST_ADMIN");
            return false;
        }
    }

    private User create(String name, String email, Role role) {
        return users.save(new User(name, email, "not-a-real-hash", role));
    }

    private ResultActions create(String json) throws Exception {
        return mvc.perform(post("/api/users").with(user("admin").roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions reset(long id, String password) throws Exception {
        return mvc.perform(put("/api/users/" + id + "/password").with(user("admin").roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"" + password + "\"}"));
    }

    private User reload(User user) {
        return users.findById(user.getId()).orElseThrow();
    }

    private ResultActions list(String query) throws Exception {
        return mvc.perform(get("/api/users" + query).with(user("admin").roles("ADMIN"))).andExpect(status().isOk());
    }

    private ResultActions change(User target, String json) throws Exception {
        return mvc.perform(patch("/api/users/" + target.getId()).with(user("admin").roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
