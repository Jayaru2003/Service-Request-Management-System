package com.visionroot.servicerequest.request;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Alice owns the request. AuthIT covers logging in, so these tests start already logged in. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AttachmentIT {

    private static final byte[] TEXT = "It broke at 10:00.".getBytes(StandardCharsets.UTF_8);

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private ServiceRequestRepository requests;

    @Autowired
    private AttachmentService attachments;

    @Autowired
    private JdbcTemplate jdbc;

    private User alice;
    private User bob;
    private User admin;
    private long requestId;

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM service_requests");
        jdbc.update("DELETE FROM users");
        alice = users.save(new User("Alice", "alice@example.com", "not-a-real-hash", Role.USER));
        bob = users.save(new User("Bob", "bob@example.com", "not-a-real-hash", Role.USER));
        admin = users.save(new User("Admin", "admin@example.com", "not-a-real-hash", Role.ADMIN));
        requestId = requests.save(new ServiceRequest(alice, "Title", "Description", RequestCategory.OTHER,
                RequestPriority.LOW)).getId();
    }

    @Test
    void ownerAttachesAFileThatTheAdminCanDownload() throws Exception {
        String location = upload(alice, "error Ü.log", TEXT)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("error Ü.log"))
                .andExpect(jsonPath("$.contentType").value("text/plain"))
                .andExpect(jsonPath("$.size").value(TEXT.length))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.content").doesNotExist())
                .andReturn().getResponse().getHeader("Location");

        send(admin, get(location))
                .andExpect(status().isOk())
                .andExpect(content().bytes(TEXT))
                .andExpect(content().contentTypeCompatibleWith("text/plain"))
                .andExpect(header().string("Content-Disposition", startsWith("attachment;")))
                .andExpect(header().string("Content-Disposition", containsString("error%20%C3%9C.log")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
        send(admin, get(files())).andExpect(status().isOk()).andExpect(jsonPath("$[*].name", contains("error Ü.log")));
    }

    @Test
    void safeTypesCanBeViewedInTheBrowser() throws Exception {
        long text = attach();
        long word = attachments.add(requestId, "a.docx", new byte[] {'P', 'K', 3, 4}, principal(alice)).id();

        send(admin, get(files() + "/" + text + "?view=true")).andExpect(status().isOk())
                .andExpect(content().bytes(TEXT))
                .andExpect(header().string("Content-Type", "text/plain;charset=UTF-8"))
                .andExpect(header().string("Content-Disposition", startsWith("inline;")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
        send(admin, get(files() + "/" + word + "?view=true")).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", startsWith("attachment;")));
        send(bob, get(files() + "/" + text + "?view=true")).andExpect(status().isNotFound());
    }

    @Test
    void someoneElsesFilesLookMissing() throws Exception {
        long id = attach();

        send(bob, get(files())).andExpect(status().isNotFound());
        send(bob, get(files() + "/" + id)).andExpect(status().isNotFound());
        send(bob, delete(files() + "/" + id)).andExpect(status().isNotFound());
        upload(bob, "a.txt", TEXT).andExpect(status().isNotFound());
        assertThat(count()).isEqualTo(1);
    }

    @Test
    void aFileCannotBeReachedThroughAnotherRequest() throws Exception {
        long id = attach();
        long bobsRequest = requests.save(new ServiceRequest(bob, "Title", "Description", RequestCategory.OTHER,
                RequestPriority.LOW)).getId();
        String path = "/api/requests/" + bobsRequest + "/attachments/" + id;

        send(bob, get(path)).andExpect(status().isNotFound());
        send(bob, delete(path)).andExpect(status().isNotFound());
        assertThat(count()).isEqualTo(1);
    }

    @Test
    void adminsCannotChangeTheFilesOfOthers() throws Exception {
        long id = attach();

        upload(admin, "a.txt", TEXT).andExpect(status().isForbidden());
        send(admin, delete(files() + "/" + id)).andExpect(status().isForbidden());
    }

    @Test
    void ownerRemovesAFile() throws Exception {
        long id = attach();

        send(alice, delete(files() + "/" + id)).andExpect(status().isNoContent());
        send(alice, get(files() + "/" + id)).andExpect(status().isNotFound());
        send(alice, delete(files() + "/" + id)).andExpect(status().isNotFound());
        // Both steps stay visible in the request's history.
        send(admin, get("/api/requests/" + requestId + "/edits"))
                .andExpect(jsonPath("$[*].field", contains("FILE", "FILE")))
                .andExpect(jsonPath("$[0].from").isEmpty())
                .andExpect(jsonPath("$[0].to").isNotEmpty())
                .andExpect(jsonPath("$[1].from").isNotEmpty())
                .andExpect(jsonPath("$[1].to").isEmpty());
    }

    @Test
    void filesCanBeAddedButNotRemovedOnceWorkHasStarted() throws Exception {
        long id = attach();
        setStatus(RequestStatus.IN_PROGRESS);

        upload(alice, "a.txt", TEXT).andExpect(status().isCreated());
        send(alice, delete(files() + "/" + id)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("REQUEST_NOT_EDITABLE"));
    }

    @ParameterizedTest
    @EnumSource(value = RequestStatus.class, names = {"RESOLVED", "CANCELLED"})
    void closedRequestsAcceptNoFiles(RequestStatus status) throws Exception {
        setStatus(status);

        upload(alice, "a.txt", TEXT).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("REQUEST_CLOSED"));
    }

    @Test
    void invalidFilesAreRejected() throws Exception {
        for (MockMultipartFile file : List.of(
                file("empty.txt", new byte[0]), file("page.html", TEXT), file("fake.png", TEXT), file("", TEXT),
                file("x".repeat(150) + ".txt", TEXT))) {
            upload(alice, file).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("INVALID_FILE"));
        }
        send(alice, multipart(files())).andExpect(status().isBadRequest());
        assertThat(count()).isZero();
    }

    @Test
    void onlyTheLastPartOfAPathIsKeptAsTheName() throws Exception {
        upload(alice, "C:\\secret\\..\\no\r\ntes.txt", TEXT).andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("notes.txt"));
    }

    @Test
    void uploadsAtTheSameMomentCannotExceedTheLimit() throws Exception {
        CurrentUser owner = principal(alice);
        List<Callable<String>> uploads = new ArrayList<>();
        for (int i = 0; i < AttachmentService.MAX_FILES + 3; i++) {
            uploads.add(() -> {
                try {
                    attachments.add(requestId, "a.txt", TEXT, owner);
                    return "OK";
                } catch (ApiException ex) {
                    return ex.getCode();
                }
            });
        }
        List<String> results = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(uploads.size())) {
            for (Future<String> result : pool.invokeAll(uploads)) {
                results.add(result.get());
            }
        }

        assertThat(results).filteredOn("OK"::equals).hasSize(AttachmentService.MAX_FILES);
        assertThat(results).filteredOn("TOO_MANY_FILES"::equals).hasSize(3);
        assertThat(count()).isEqualTo(AttachmentService.MAX_FILES);
    }

    @Test
    void everyEndpointNeedsALogin() throws Exception {
        for (AbstractMockHttpServletRequestBuilder<?> attempt : List.of(get(files()), get(files() + "/1"),
                delete(files() + "/1"), multipart(files()).file(file("a.txt", TEXT)))) {
            mvc.perform(attempt.with(csrf())).andExpect(status().isUnauthorized());
        }
    }

    private String files() {
        return "/api/requests/" + requestId + "/attachments";
    }

    private long attach() {
        return attachments.add(requestId, "a.txt", TEXT, principal(alice)).id();
    }

    private int count() {
        return jdbc.queryForObject("SELECT count(*) FROM request_attachments", Integer.class);
    }

    private void setStatus(RequestStatus status) {
        jdbc.update("UPDATE service_requests SET status = ? WHERE id = ?", status.name(), requestId);
    }

    /** Claims a wrong type, which the backend must ignore. */
    private static MockMultipartFile file(String name, byte[] content) {
        return new MockMultipartFile("file", name, "text/html", content);
    }

    private ResultActions upload(User user, String name, byte[] content) throws Exception {
        return upload(user, file(name, content));
    }

    private ResultActions upload(User user, MockMultipartFile file) throws Exception {
        return send(user, multipart(files()).file(file));
    }

    private static CurrentUser principal(User user) {
        return new CurrentUser(user.getId(), user.getName(), user.getEmail(), user.getRole(), false);
    }

    private ResultActions send(User user, AbstractMockHttpServletRequestBuilder<?> request) throws Exception {
        return mvc.perform(request
                .with(csrf())
                .with(authentication(UsernamePasswordAuthenticationToken.authenticated(
                        principal(user), null, AuthorityUtils.createAuthorityList("ROLE_" + user.getRole())))));
    }
}
