package com.visionroot.servicerequest.request;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import java.net.URI;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Alice and Bob are users. AuthIT covers logging in, so these tests start already logged in. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class RequestIT {

    private static final String VALID = """
            {"title":"New title","description":"New description","category":"BILLING","priority":"HIGH"}""";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    @MockitoBean
    private JavaMailSender mail;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private ServiceRequestRepository requests;

    @Autowired
    private JdbcTemplate jdbc;

    private User alice;
    private User bob;
    private User admin;

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM service_requests");
        jdbc.update("DELETE FROM users");
        alice = users.save(new User("Alice", "alice@example.com", "not-a-real-hash", Role.USER));
        bob = users.save(new User("Bob", "bob@example.com", "not-a-real-hash", Role.USER));
        admin = users.save(new User("Admin", "admin@example.com", "not-a-real-hash", Role.ADMIN));
    }

    // Create

    @Test
    void createdRequestIsPendingAndCanBeReadBack() throws Exception {
        String location = send(alice, post("/api/requests"), """
                {"title":"  Broken laptop ","description":"It will not start.","category":"TECHNICAL","priority":"HIGH"}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andReturn().getResponse().getHeader("Location");

        send(alice, get(location))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Broken laptop"))
                .andExpect(jsonPath("$.description").value("It will not start."))
                .andExpect(jsonPath("$.category").value("TECHNICAL"))
                .andExpect(jsonPath("$.priority").value("HIGH"))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.owner.email").value("alice@example.com"))
                .andExpect(jsonPath("$.owner.passwordHash").doesNotExist());
    }

    @Test
    void statusAndOwnerSentByTheClientAreIgnored() throws Exception {
        send(alice, post("/api/requests"), """
                {"title":"T","description":"D","category":"OTHER","priority":"LOW",
                 "status":"RESOLVED","userId":%d,"owner":{"id":%d}}""".formatted(bob.getId(), bob.getId()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.owner.id").value(alice.getId()));
    }

    @Test
    void missingFieldsAreAllReported() throws Exception {
        send(alice, post("/api/requests"), """
                {"title":" "}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fieldErrors.title").value("Title is required"))
                .andExpect(jsonPath("$.fieldErrors.description").value("Description is required"))
                .andExpect(jsonPath("$.fieldErrors.category").value("Category is required"))
                .andExpect(jsonPath("$.fieldErrors.priority").value("Priority is required"));
    }

    @Test
    void textThatDoesNotFitTheDatabaseIsRejected() throws Exception {
        send(alice, post("/api/requests"), """
                {"title":"%s","description":"a\\u0000b","category":"OTHER","priority":"LOW"}"""
                .formatted("x".repeat(151)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.title").value("Title must be at most 150 characters"))
                .andExpect(jsonPath("$.fieldErrors.description").value("Description contains an invalid character"));
    }

    @ParameterizedTest
    @CsvSource({"'\"URGENT\"'", "2"})
    void unknownPriorityNamesTheAllowedValues(String priority) throws Exception {
        send(alice, post("/api/requests"), """
                {"title":"T","description":"D","category":"OTHER","priority":%s}""".formatted(priority))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.priority").value("Must be one of: LOW, MEDIUM, HIGH"));
    }

    // Ownership

    @Test
    void anotherUsersRequestLooksMissing() throws Exception {
        long id = create(alice, "Private", RequestStatus.PENDING);

        for (MockHttpServletRequestBuilder attempt : new MockHttpServletRequestBuilder[] {
                get("/api/requests/" + id), get("/api/requests/" + id + "/history"), put("/api/requests/" + id).content(VALID), delete("/api/requests/" + id)}) {
            send(bob, attempt).andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.message").value("This request was not found."));
        }

        send(bob, get("/api/requests/999999")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("This request was not found."));
        assertThat(requests.findById(id).orElseThrow())
                .returns("Private", ServiceRequest::getTitle)
                .returns(RequestStatus.PENDING, ServiceRequest::getStatus);
    }

    @Test
    void usersListOnlyTheirOwnRequestsAndAdminsListAll() throws Exception {
        create(alice, "From Alice", RequestStatus.PENDING);
        create(bob, "From Bob", RequestStatus.PENDING);

        list(alice, "").andExpect(jsonPath("$.items[*].title", contains("From Alice")))
                .andExpect(jsonPath("$.totalItems").value(1));
        list(alice, "?search=Bob").andExpect(jsonPath("$.items", hasSize(0)));
        list(admin, "").andExpect(jsonPath("$.items[*].owner.name", containsInAnyOrder("Alice", "Bob")));
    }

    @Test
    void adminCanViewButNotEditSomeoneElsesRequest() throws Exception {
        long id = create(alice, "Original", RequestStatus.PENDING);

        send(admin, get("/api/requests/" + id)).andExpect(status().isOk());
        send(admin, put("/api/requests/" + id), VALID)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        assertThat(requests.findById(id).orElseThrow().getTitle()).isEqualTo("Original");
    }

    @Test
    void invalidIdIsABadRequest() throws Exception {
        send(alice, get("/api/requests/abc")).andExpect(status().isBadRequest());
    }

    // Edit and cancel

    @Test
    void ownerCanEditAPendingRequest() throws Exception {
        long id = create(alice, "Original", RequestStatus.PENDING);

        send(alice, put("/api/requests/" + id), VALID).andExpect(status().isOk());

        ServiceRequest saved = requests.findById(id).orElseThrow();
        assertThat(saved.getTitle()).isEqualTo("New title");
        assertThat(saved.getDescription()).isEqualTo("New description");
        assertThat(saved.getCategory()).isEqualTo(RequestCategory.BILLING);
        assertThat(saved.getPriority()).isEqualTo(RequestPriority.HIGH);
        assertThat(saved.getUpdatedAt()).isAfter(saved.getCreatedAt());
    }

    @ParameterizedTest
    @EnumSource(value = RequestStatus.class, names = "PENDING", mode = EnumSource.Mode.EXCLUDE)
    void editingIsRejectedOnceWorkHasStarted(RequestStatus current) throws Exception {
        long id = create(alice, "Original", current);

        send(alice, put("/api/requests/" + id), VALID)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("REQUEST_NOT_EDITABLE"));
        assertThat(requests.findById(id).orElseThrow().getTitle()).isEqualTo("Original");
    }

    @ParameterizedTest
    @CsvSource({"PENDING, 200, CANCELLED", "IN_PROGRESS, 200, CANCELLED",
            "RESOLVED, 409, RESOLVED", "CANCELLED, 409, CANCELLED"})
    void ownerCanCancelOnlyAnUnfinishedRequest(RequestStatus current, int httpStatus, RequestStatus after)
            throws Exception {
        long id = create(alice, "To cancel", current);

        send(alice, delete("/api/requests/" + id)).andExpect(status().is(httpStatus));

        // The record is kept in every case.
        assertThat(requests.findById(id).orElseThrow().getStatus()).isEqualTo(after);
    }

    @Test
    void cancellationMessageIsShownInTheHistoryAndEmailedToTheOwner() throws Exception {
        long id = create(alice, "Broken laptop", RequestStatus.PENDING);

        send(admin, delete("/api/requests/" + id), "{\"message\": \"  Please ask the branch office.  \"}")
                .andExpect(status().isOk());

        send(alice, get("/api/requests/" + id + "/history"))
                .andExpect(jsonPath("$[0].message").value("Please ask the branch office."));
        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, timeout(5000)).send(sent.capture());
        assertThat(sent.getValue().getText()).contains("Message: Please ask the branch office.");
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"message\": null}", "{\"message\": \"   \"}"})
    void cancellationMessageIsOptional(String body) throws Exception {
        long id = create(alice, "To cancel", RequestStatus.PENDING);

        send(alice, delete("/api/requests/" + id), body).andExpect(status().isOk());

        send(alice, get("/api/requests/" + id + "/history"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].message").isEmpty());
    }

    @Test
    void tooLongCancellationMessageIsRejected() throws Exception {
        long id = create(alice, "To cancel", RequestStatus.PENDING);

        send(alice, delete("/api/requests/" + id), "{\"message\": \"" + "a".repeat(501) + "\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.message").value("Message must be at most 500 characters"));
        assertThat(requests.findById(id).orElseThrow().getStatus()).isEqualTo(RequestStatus.PENDING);
    }

    // Status changes

    @Test
    void adminMovesARequestThroughTheWorkflow() throws Exception {
        long id = create(alice, "Workflow", RequestStatus.PENDING);

        changeStatus(admin, id, "IN_PROGRESS").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        changeStatus(admin, id, "RESOLVED").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));
        changeStatus(admin, id, "PENDING").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATUS_TRANSITION"));
        assertThat(requests.findById(id).orElseThrow().getStatus()).isEqualTo(RequestStatus.RESOLVED);
    }

    @Test
    void historyRecordsWhoChangedTheStatus() throws Exception {
        long id = create(alice, "Tracked", RequestStatus.PENDING);
        send(alice, get("/api/requests/" + id + "/history")).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        changeStatus(admin, id, "IN_PROGRESS").andExpect(status().isOk());
        send(alice, delete("/api/requests/" + id)).andExpect(status().isOk());

        for (User viewer : new User[] {alice, admin}) {
            send(viewer, get("/api/requests/" + id + "/history")).andExpect(status().isOk())
                    .andExpect(jsonPath("$[*].from", contains("PENDING", "IN_PROGRESS")))
                    .andExpect(jsonPath("$[*].to", contains("IN_PROGRESS", "CANCELLED")))
                    .andExpect(jsonPath("$[*].changedBy", contains("Admin", "Alice")))
                    .andExpect(jsonPath("$[0].changedAt").isNotEmpty());
        }
    }

    @Test
    void rejectedStatusChangeLeavesNoHistory() throws Exception {
        long id = create(alice, "Tracked", RequestStatus.PENDING);

        changeStatus(admin, id, "RESOLVED").andExpect(status().isConflict());

        send(admin, get("/api/requests/" + id + "/history")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void ownerIsEmailedWhenAnAdminChangesTheStatus() throws Exception {
        long id = create(alice, "Broken laptop", RequestStatus.PENDING);

        changeStatus(admin, id, "IN_PROGRESS").andExpect(status().isOk());

        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, timeout(5000)).send(sent.capture());
        assertThat(sent.getValue().getTo()).containsExactly("alice@example.com");
        assertThat(sent.getValue().getSubject()).isEqualTo("Your request is now in progress");
        assertThat(sent.getValue().getText()).contains("Broken laptop", "/requests/" + id);
    }

    @Test
    void noEmailForOwnOrRejectedChanges() throws Exception {
        long id = create(alice, "Mine", RequestStatus.PENDING);

        changeStatus(admin, id, "RESOLVED").andExpect(status().isConflict());
        send(alice, delete("/api/requests/" + id)).andExpect(status().isOk());

        verify(mail, after(1000).never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void statusChangesEvenIfTheMailServerIsDown() throws Exception {
        doThrow(new MailSendException("down")).when(mail).send(any(SimpleMailMessage.class));
        long id = create(alice, "Mine", RequestStatus.PENDING);

        changeStatus(admin, id, "IN_PROGRESS").andExpect(status().isOk());

        verify(mail, timeout(5000)).send(any(SimpleMailMessage.class));
        assertThat(requests.findById(id).orElseThrow().getStatus()).isEqualTo(RequestStatus.IN_PROGRESS);
    }

    @Test
    void usersCannotUseTheStatusEndpointEvenOnTheirOwnRequest() throws Exception {
        long id = create(alice, "Mine", RequestStatus.PENDING);

        changeStatus(alice, id, "IN_PROGRESS").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        assertThat(requests.findById(id).orElseThrow().getStatus()).isEqualTo(RequestStatus.PENDING);
    }

    @Test
    void unknownStatusIsRejected() throws Exception {
        long id = create(alice, "Mine", RequestStatus.PENDING);

        changeStatus(admin, id, "LOST").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.status")
                        .value("Must be one of: PENDING, IN_PROGRESS, RESOLVED, CANCELLED"));
        send(admin, patch("/api/requests/" + id + "/status"), "{}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.status").value("Status is required"));
    }

    // Search, filters, sorting and pagination

    @Test
    void searchMatchesTitleOrDescriptionIgnoringCase() throws Exception {
        create(alice, "PAYMENT failed", RequestStatus.PENDING);
        jdbc.update("UPDATE service_requests SET description = 'About my last payment' WHERE id = ?",
                create(bob, "Question", RequestStatus.PENDING));
        create(bob, "Printer", RequestStatus.PENDING);

        list(admin, "?search=payment")
                .andExpect(jsonPath("$.items[*].title", containsInAnyOrder("PAYMENT failed", "Question")));
    }

    @ParameterizedTest
    @CsvSource({"%, 100% broken", "_, snake_case", "\\, back\\slash"})
    void searchTreatsWildcardsAsOrdinaryText(String search, String expected) throws Exception {
        for (String title : new String[] {"100% broken", "snake_case", "back\\slash", "plain"}) {
            create(alice, title, RequestStatus.PENDING);
        }

        send(admin, get("/api/requests").param("search", search)).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].title", contains(expected)));
    }

    @Test
    void filtersAreCombined() throws Exception {
        create(alice, "Match", RequestStatus.PENDING, RequestCategory.BILLING, RequestPriority.HIGH);
        create(alice, "Status differs", RequestStatus.CANCELLED, RequestCategory.BILLING, RequestPriority.HIGH);
        create(alice, "Category differs", RequestStatus.PENDING, RequestCategory.OTHER, RequestPriority.HIGH);
        create(alice, "Priority differs", RequestStatus.PENDING, RequestCategory.BILLING, RequestPriority.LOW);

        list(admin, "?status=PENDING&category=BILLING&priority=HIGH")
                .andExpect(jsonPath("$.items[*].title", contains("Match")));
        // Empty values, as sent by a form with nothing selected, mean no filter.
        list(admin, "?status=&category=&priority=&search=&sort=&order=&page=&limit=")
                .andExpect(jsonPath("$.totalItems").value(4));
    }

    @Test
    void sortsByDateAndByPriorityImportance() throws Exception {
        createdDaysAgo(3, create(alice, "Medium", RequestStatus.PENDING, RequestCategory.OTHER, RequestPriority.MEDIUM));
        createdDaysAgo(1, create(alice, "Low", RequestStatus.PENDING, RequestCategory.OTHER, RequestPriority.LOW));
        createdDaysAgo(2, create(alice, "High", RequestStatus.PENDING, RequestCategory.OTHER, RequestPriority.HIGH));

        list(admin, "").andExpect(jsonPath("$.items[*].title", contains("Low", "High", "Medium")));
        list(admin, "?order=asc").andExpect(jsonPath("$.items[*].title", contains("Medium", "High", "Low")));
        list(admin, "?sort=priority").andExpect(jsonPath("$.items[*].title", contains("High", "Medium", "Low")));
    }

    @Test
    void pagesDoNotOverlapAndReportTheTotals() throws Exception {
        for (int i = 1; i <= 5; i++) {
            create(alice, "Request " + i, RequestStatus.PENDING);
        }
        jdbc.update("UPDATE service_requests SET created_at = now()"); // Identical dates

        list(admin, "?page=1&limit=2")
                .andExpect(jsonPath("$.items[*].title", contains("Request 5", "Request 4")))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.limit").value(2))
                .andExpect(jsonPath("$.totalItems").value(5))
                .andExpect(jsonPath("$.totalPages").value(3));
        list(admin, "?page=3&limit=2").andExpect(jsonPath("$.items[*].title", contains("Request 1")));
        list(admin, "?page=1000000&limit=100").andExpect(jsonPath("$.items", hasSize(0)));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "page=0 | page | Page must be at least 1",
            "page=abc | page | Invalid value",
            "page=2147483647 | page | Page must be at most 1000000",
            "limit=101 | limit | Limit must be at most 100",
            "status=LOST | status | Must be one of: PENDING, IN_PROGRESS, RESOLVED, CANCELLED",
            "sort=user.passwordHash | sort | Must be one of: createdAt, updatedAt, priority",
            "order=up | order | Must be one of: asc, desc",
            "search=%00 | search | Search contains an invalid character"})
    void badListParametersAreRejected(String parameter, String field, String message) throws Exception {
        send(admin, get(URI.create("/api/requests?" + parameter)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fieldErrors." + field).value(message));
    }

    // Statistics

    @Test
    void statisticsCountOpenRequestsAndRecentWeeks() throws Exception {
        create(alice, "Open", RequestStatus.PENDING, RequestCategory.BILLING, RequestPriority.LOW);
        create(bob, "Also open", RequestStatus.IN_PROGRESS, RequestCategory.BILLING, RequestPriority.LOW);
        create(bob, "Finished", RequestStatus.RESOLVED, RequestCategory.TECHNICAL, RequestPriority.LOW);
        createdDaysAgo(7, create(bob, "Last week", RequestStatus.CANCELLED));
        createdDaysAgo(70, create(bob, "Too old", RequestStatus.CANCELLED));

        send(admin, get("/api/requests/statistics")).andExpect(status().isOk())
                .andExpect(jsonPath("$.openByCategory[*].category",
                        contains("TECHNICAL", "BILLING", "ACCOUNT", "OTHER")))
                .andExpect(jsonPath("$.openByCategory[*].count", contains(0, 2, 0, 0)))
                .andExpect(jsonPath("$.createdByWeek[*].count", contains(0, 0, 0, 0, 0, 0, 1, 3)));
    }

    @Test
    void usersCannotSeeStatistics() throws Exception {
        send(alice, get("/api/requests/statistics")).andExpect(status().isForbidden());
    }

    @Test
    void everyEndpointNeedsALogin() throws Exception {
        for (MockHttpServletRequestBuilder attempt : new MockHttpServletRequestBuilder[] {
                get("/api/requests"), post("/api/requests"), get("/api/requests/1"),
                get("/api/requests/1/history"), get("/api/requests/statistics"), put("/api/requests/1"),
                delete("/api/requests/1"), patch("/api/requests/1/status")}) {
            mvc.perform(attempt.with(csrf())).andExpect(status().isUnauthorized());
        }
    }

    private long create(User owner, String title, RequestStatus status) {
        return create(owner, title, status, RequestCategory.OTHER, RequestPriority.LOW);
    }

    private long create(User owner, String title, RequestStatus status, RequestCategory category,
            RequestPriority priority) {
        long id = requests.save(new ServiceRequest(owner, title, "Description", category, priority)).getId();
        jdbc.update("UPDATE service_requests SET status = ? WHERE id = ?", status.name(), id);
        return id;
    }

    private void createdDaysAgo(int days, long id) {
        jdbc.update("UPDATE service_requests SET created_at = now() - make_interval(days => ?) WHERE id = ?", days, id);
    }

    private ResultActions list(User user, String query) throws Exception {
        return send(user, get("/api/requests" + query)).andExpect(status().isOk());
    }

    private ResultActions changeStatus(User user, long id, String next) throws Exception {
        return send(user, patch("/api/requests/" + id + "/status"), "{\"status\":\"" + next + "\"}");
    }

    private ResultActions send(User user, MockHttpServletRequestBuilder request, String json) throws Exception {
        return send(user, request.content(json));
    }

    private ResultActions send(User user, MockHttpServletRequestBuilder request) throws Exception {
        CurrentUser principal = new CurrentUser(user.getId(), user.getName(), user.getEmail(), user.getRole(), false);
        return mvc.perform(request
                .contentType(MediaType.APPLICATION_JSON)
                .with(csrf())
                .with(authentication(UsernamePasswordAuthenticationToken.authenticated(
                        principal, null, AuthorityUtils.createAuthorityList("ROLE_" + user.getRole())))));
    }
}
