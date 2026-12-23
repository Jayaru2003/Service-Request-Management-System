package com.visionroot.servicerequest.request;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

/** Builds the WHERE clause of the request list. */
final class RequestSpecifications {

    private static final char ESCAPE = '\\';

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
            if (filters.category() != null) {
                predicates.add(cb.equal(root.get("category"), filters.category()));
            }
            if (filters.priority() != null) {
                predicates.add(cb.equal(root.get("priority"), filters.priority()));
            }
            if (StringUtils.hasText(filters.search())) {
                predicates.add(containsText(root, cb, filters.search().trim()));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static Predicate containsText(Root<ServiceRequest> root, CriteriaBuilder cb, String text) {
        // Escaped, so % and _ are matched as ordinary characters.
        String escaped = text.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        String pattern = "%" + escaped + "%";
        return cb.or(
                cb.like(cb.lower(root.get("title")), pattern, ESCAPE),
                cb.like(cb.lower(root.get("description")), pattern, ESCAPE));
    }
}
