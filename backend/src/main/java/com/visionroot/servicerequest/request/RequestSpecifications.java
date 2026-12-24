package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.common.TextSearch;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

/** Builds the WHERE clause of the request list. */
final class RequestSpecifications {

    private RequestSpecifications() {
    }

    static Specification<ServiceRequest> ownedBy(Long userId) {
        return (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
    }

    static Specification<ServiceRequest> matching(RequestQuery filters) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (filters.status() != null) {
                predicates.add(cb.equal(root.get("status"), filters.status()));
            }
            if (StringUtils.hasText(filters.category())) {
                predicates.add(cb.equal(root.get("category"), filters.category()));
            }
            if (filters.priority() != null) {
                predicates.add(cb.equal(root.get("priority"), filters.priority()));
            }
            if (StringUtils.hasText(filters.search())) {
                predicates.add(TextSearch.anyContains(root, cb, filters.search(), "title", "description"));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
