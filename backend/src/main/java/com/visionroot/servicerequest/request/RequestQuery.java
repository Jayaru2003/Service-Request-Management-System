package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.common.TextSearch;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/** Query parameters of the request list. All are optional, and filters are combined with AND. */
record RequestQuery(
        @Parameter(description = "Page number, starting at 1 (the default)")
        @Min(value = 1, message = "Page must be at least 1")
        @Max(value = 1_000_000, message = "Page must be at most 1000000")
        Integer page,

        @Parameter(description = "Requests per page. Defaults to 10")
        @Min(value = 1, message = "Limit must be at least 1")
        @Max(value = 100, message = "Limit must be at most 100")
        Integer limit,

        @Parameter(description = "Text to find in the title or description, ignoring case")
        @Size(max = 100, message = "Search must be at most 100 characters")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Search contains an invalid character")
        String search,

        RequestStatus status,

        @Parameter(description = "The code of a category")
        @Pattern(regexp = TextSearch.NO_NUL, message = "Category contains an invalid character")
        String category,

        RequestPriority priority,

        @Parameter(description = "createdAt (the default), updatedAt or priority")
        @Pattern(regexp = "createdAt|updatedAt|priority",
                message = "Must be one of: createdAt, updatedAt, priority")
        String sort,

        @Parameter(description = "asc or desc (the default)")
        @Pattern(regexp = "asc|desc", message = "Must be one of: asc, desc")
        String order) {

    RequestQuery {
        page = page == null ? 1 : page;
        limit = limit == null ? 10 : limit;
        sort = sort == null || sort.isEmpty() ? "createdAt" : sort;
        order = order == null || order.isEmpty() ? "desc" : order;
    }

    Pageable toPageable() {
        return PageRequest.of(page - 1, limit, toSort());
    }

    Sort toSort() {
        // Priority is stored as text, which would sort alphabetically.
        String property = sort.equals("priority") ? "priorityRank" : sort;
        // The id makes the order unique, so no request is repeated or skipped between pages.
        return Sort.by(Sort.Direction.fromString(order), property).and(Sort.by(Sort.Direction.DESC, "id"));
    }
}
