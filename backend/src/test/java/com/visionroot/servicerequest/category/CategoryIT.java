package com.visionroot.servicerequest.category;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.visionroot.servicerequest.common.ApiException;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Starts each test with the categories Billing and Other. RequestIT covers how requests use them. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class CategoryIT {

    private static final String DEACTIVATE = "{\"active\":false}";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private CategoryRepository categories;

    @Autowired
    private CategoryService service;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM service_requests"); // The local .env may seed a demo user with requests
        jdbc.update("DELETE FROM categories");
        jdbc.update("INSERT INTO categories (code, name) VALUES ('OTHER', 'Other'), ('BILLING', 'Billing')");
    }

    @Test
    void everyoneCanReadButOnlyAdminsCanChange() throws Exception {
        mvc.perform(get("/api/categories")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/categories").with(user("alice").roles("USER"))).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].code", contains("BILLING", "OTHER")));
        mvc.perform(post("/api/categories").with(user("alice").roles("USER")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Mine\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/categories/OTHER").with(user("alice").roles("USER")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(DEACTIVATE))
                .andExpect(status().isForbidden());
    }

    @Test
    void newCategoriesAreActiveAndSortedByName() throws Exception {
        create("  hardware ").andExpect(status().isCreated())
                .andExpect(jsonPath("$.code", startsWith("CATEGORY_")))
                .andExpect(jsonPath("$.name").value("hardware"))
                .andExpect(jsonPath("$.active").value(true));
        create("Zoë").andExpect(status().isCreated());

        list().andExpect(jsonPath("$[*].name", contains("Billing", "hardware", "Other", "Zoë")));
    }

    @Test
    void renamingAndDeactivatingLeaveTheRestTheSame() throws Exception {
        change("BILLING", "{\"name\":\" Payments \"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("BILLING"))
                .andExpect(jsonPath("$.name").value("Payments"))
                .andExpect(jsonPath("$.active").value(true));
        change("BILLING", DEACTIVATE).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Payments"))
                .andExpect(jsonPath("$.active").value(false));
        change("BILLING", "{\"active\":true}").andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void aNameCanBeUsedOnceWhateverItsCase() throws Exception {
        create("BILLING").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CATEGORY_NAME_TAKEN"));
        change("OTHER", "{\"name\":\"billing\"}").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CATEGORY_NAME_TAKEN"));
        // Correcting the case of its own name is fine.
        change("OTHER", "{\"name\":\"OTHER\"}").andExpect(status().isOk());
    }

    @ParameterizedTest
    @CsvSource({"' ', Name is required", "a\\u0000b, Name contains an invalid character",
            "12345678901234567890123456789012345678901, Name must be at most 40 characters"})
    void badNamesAreRejected(String name, String message) throws Exception {
        create(name).andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.name").value(message));
        change("OTHER", "{\"name\":\"" + name + "\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").value(message));
    }

    @Test
    void emptyChangesAndUnknownCategoriesAreRejected() throws Exception {
        create("").andExpect(status().isBadRequest());
        change("OTHER", "{}").andExpect(status().isBadRequest());
        change("NOPE", "{\"name\":\"New\"}").andExpect(status().isNotFound());
    }

    @Test
    void lastActiveCategoryCannotBeDeactivated() throws Exception {
        change("BILLING", DEACTIVATE).andExpect(status().isOk());

        change("OTHER", DEACTIVATE).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LAST_CATEGORY"));
        // An inactive one can still be sent again.
        change("BILLING", DEACTIVATE).andExpect(status().isOk());
    }

    @RepeatedTest(5)
    void twoAdminsCannotDeactivateTheLastTwoTogether() {
        CompletableFuture.allOf(Stream.of("BILLING", "OTHER")
                .map(code -> CompletableFuture.runAsync(() -> {
                    try {
                        service.update(code, new CategoryUpdate(null, false));
                    } catch (ApiException ex) {
                        assertThat(ex.getCode()).isEqualTo("LAST_CATEGORY");
                    }
                })).toArray(CompletableFuture[]::new)).join();

        assertThat(categories.findAll()).filteredOn(Category::isActive).hasSize(1);
    }

    private ResultActions list() throws Exception {
        return mvc.perform(get("/api/categories").with(user("admin").roles("ADMIN"))).andExpect(status().isOk());
    }

    private ResultActions create(String name) throws Exception {
        return mvc.perform(post("/api/categories").with(user("admin").roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"" + name + "\"}"));
    }

    private ResultActions change(String code, String json) throws Exception {
        return mvc.perform(patch("/api/categories/" + code).with(user("admin").roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
