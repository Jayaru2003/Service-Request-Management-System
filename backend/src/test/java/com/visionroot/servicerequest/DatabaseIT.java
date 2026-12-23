package com.visionroot.servicerequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.visionroot.servicerequest.auth.Session;
import com.visionroot.servicerequest.auth.SessionRepository;
import com.visionroot.servicerequest.request.RequestCategory;
import com.visionroot.servicerequest.request.RequestPriority;
import com.visionroot.servicerequest.request.RequestStatus;
import com.visionroot.servicerequest.request.ServiceRequest;
import com.visionroot.servicerequest.request.ServiceRequestRepository;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import java.sql.ResultSet;
import java.sql.Statement;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Builds an empty PostgreSQL from the migrations, then checks the seed data and the constraints. */
@SpringBootTest(properties = {
        "app.seed.admin-email=Admin@Example.com",
        "app.seed.admin-password=admin-test-password",
        "app.seed.demo-email=demo@example.com",
        "app.seed.demo-password=demo-test-password"
})
@Testcontainers
class DatabaseIT {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired
    private UserRepository users;

    @Autowired
    private SessionRepository sessions;

    @Autowired
    private ServiceRequestRepository requests;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private ApplicationRunner seedData;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void seedsAnAdminWithALowercaseEmailAndHashedPassword() {
        User admin = users.findByEmail("admin@example.com").orElseThrow();

        assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
        assertThat(admin.isActive()).isTrue();
        assertThat(admin.getPasswordHash()).isNotEqualTo("admin-test-password");
        assertThat(passwordEncoder.matches("admin-test-password", admin.getPasswordHash())).isTrue();
    }

    @Test
    void seedsOneDemoRequestInEveryStatus() {
        assertThat(jdbc.queryForList("""
                SELECT r.status FROM service_requests r JOIN users u ON u.id = r.user_id
                WHERE u.email = 'demo@example.com'""", String.class))
                .containsExactlyInAnyOrder("PENDING", "IN_PROGRESS", "RESOLVED", "CANCELLED");
    }

    @Test
    void seededHistoryMatchesTheDemoRequests() {
        assertThat(jdbc.queryForList("""
                SELECT c.from_status || '>' || c.to_status || ' by ' || u.name
                FROM request_status_changes c JOIN users u ON u.id = c.changed_by""", String.class))
                .containsExactlyInAnyOrder("PENDING>IN_PROGRESS by Administrator",
                        "PENDING>IN_PROGRESS by Administrator", "IN_PROGRESS>RESOLVED by Administrator",
                        "PENDING>CANCELLED by Demo User");
    }

    @Test
    void seedingAgainChangesNothing() throws Exception {
        String snapshot = """
                SELECT (SELECT string_agg(id || password_hash, ',' ORDER BY id) FROM users WHERE email IN
                ('admin@example.com', 'demo@example.com')) || (SELECT count(*) FROM service_requests r
                JOIN users u ON u.id = r.user_id WHERE u.email = 'demo@example.com')""";
        String before = jdbc.queryForObject(snapshot, String.class);

        seedData.run(null);

        assertThat(jdbc.queryForObject(snapshot, String.class)).isEqualTo(before);
    }

    @Test
    void duplicateEmailIsRejectedWhateverItsCase() {
        users.save(newUser("same@example.com"));

        assertThatThrownBy(() -> users.save(newUser("SAME@example.com")))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_users_email");
    }

    @Test
    void databaseRejectsAnUnknownStatus() {
        ServiceRequest request = requests.save(newRequest(users.save(newUser("status@example.com"))));

        assertThatThrownBy(() -> jdbc.update("UPDATE service_requests SET status = 'LOST' WHERE id = ?",
                request.getId()))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_service_requests_status");
    }

    @Test
    void searchCanUseTheTextIndexes() {
        String plan = jdbc.execute((ConnectionCallback<String>) connection -> {
            try (Statement statement = connection.createStatement()) {
                // The test table is tiny, so PostgreSQL would otherwise prefer to read all of it.
                statement.execute("SET enable_seqscan = off");
                try (ResultSet rows = statement.executeQuery("""
                        EXPLAIN (FORMAT JSON) SELECT * FROM service_requests
                        WHERE lower(title) LIKE '%payment%' ESCAPE '\\'
                        OR lower(description) LIKE '%payment%' ESCAPE '\\'""")) {
                    rows.next();
                    return rows.getString(1);
                } finally {
                    statement.execute("RESET enable_seqscan");
                }
            }
        });

        assertThat(plan).contains("ix_service_requests_title_trgm", "ix_service_requests_description_trgm");
    }

    @Test
    void userWhoOwnsRequestsCannotBeDeleted() {
        User owner = users.save(newUser("owner@example.com"));
        requests.save(newRequest(owner));

        assertThatThrownBy(() -> jdbc.update("DELETE FROM users WHERE id = ?", owner.getId()))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("fk_service_requests_user");
    }

    @Test
    void deletingAUserRemovesTheirSessions() {
        User user = users.save(newUser("session@example.com"));
        sessions.save(new Session("a".repeat(64), user, Instant.now().plusSeconds(60)));
        assertThat(sessions.findByTokenHash("a".repeat(64))).isPresent();

        jdbc.update("DELETE FROM users WHERE id = ?", user.getId());

        assertThat(sessions.findByTokenHash("a".repeat(64))).isEmpty();
    }

    @Test
    void secondOfTwoSimultaneousChangesIsRejected() {
        Long id = requests.save(newRequest(users.save(newUser("version@example.com")))).getId();
        ServiceRequest first = requests.findById(id).orElseThrow();
        ServiceRequest second = requests.findById(id).orElseThrow();

        first.changeStatus(RequestStatus.IN_PROGRESS);
        requests.save(first);
        second.changeStatus(RequestStatus.CANCELLED);

        assertThatThrownBy(() -> requests.save(second)).isInstanceOf(OptimisticLockingFailureException.class);
        ServiceRequest saved = requests.findById(id).orElseThrow();
        assertThat(saved.getStatus()).isEqualTo(RequestStatus.IN_PROGRESS);
        assertThat(saved.getUpdatedAt()).isAfter(saved.getCreatedAt());
    }

    private static User newUser(String email) {
        return new User("Test User", email, "not-a-real-hash", Role.USER);
    }

    private static ServiceRequest newRequest(User owner) {
        return new ServiceRequest(owner, "Title", "Description", RequestCategory.OTHER, RequestPriority.LOW);
    }
}
