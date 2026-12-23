package com.visionroot.servicerequest.user;

import com.visionroot.servicerequest.common.TextSearch;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.persistence.criteria.Predicate;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

/** Query parameters of the user list. All are optional, and filters are combined with AND. */
record UserQuery(
        @Parameter(description = "Page number, starting at 1 (the default)")
        @Min(value = 1, message = "Page must be at least 1")
        @Max(value = 1_000_000, message = "Page must be at most 1000000")
        Integer page,

        @Parameter(description = "Users per page. Defaults to 10")
        @Min(value = 1, message = "Limit must be at least 1")
        @Max(value = 100, message = "Limit must be at most 100")
        Integer limit,

        @Parameter(description = "Text to find in the name or email, ignoring case")
        @Size(max = 100, message = "Search must be at most 100 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Search contains an invalid character")
        String search,

        Role role,

        @Parameter(description = "true for active accounts, false for deactivated ones")
        Boolean active) {

    UserQuery {
        page = page == null ? 1 : page;
        limit = limit == null ? 10 : limit;
    }

    Specification<User> toSpecification() {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (role != null) {
                predicates.add(cb.equal(root.get("role"), role));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (StringUtils.hasText(search)) {
                predicates.add(TextSearch.anyContains(root, cb, search, "name", "email"));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    /** By name. The id makes the order unique, so no user is repeated or skipped between pages. */
    Pageable toPageable() {
        return PageRequest.of(page - 1, limit, Sort.by(Sort.Order.asc("name").ignoreCase(), Sort.Order.asc("id")));
    }
}
