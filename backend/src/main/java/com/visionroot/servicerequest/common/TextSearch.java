package com.visionroot.servicerequest.common;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.util.Arrays;
import java.util.Locale;

/** Case-insensitive "contains" search over text columns. */
public final class TextSearch {

    /** Validation pattern: PostgreSQL cannot store or compare the NUL character in text. */
    public static final String NO_NUL = "[^\\x00]*";

    private static final char ESCAPE = '\\';

    private TextSearch() {
    }

    /** Matches when at least one of the fields contains the text. */
    public static Predicate anyContains(Root<?> root, CriteriaBuilder cb, String text, String... fields) {
        // Escaped, so % and _ are matched as ordinary characters.
        String escaped = text.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        String pattern = "%" + escaped + "%";
        return cb.or(Arrays.stream(fields)
                .map(field -> cb.like(cb.lower(root.get(field)), pattern, ESCAPE))
                .toArray(Predicate[]::new));
    }
}
