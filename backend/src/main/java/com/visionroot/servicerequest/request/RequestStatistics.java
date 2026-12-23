package com.visionroot.servicerequest.request;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Counts for the charts on the admin dashboard. Groups without requests are included as zero. */
@Service
class RequestStatistics {

    record Response(List<CategoryCount> openByCategory, List<WeekCount> createdByWeek) {
    }

    record CategoryCount(RequestCategory category, long count) {
    }

    /** Weeks start on Monday, in UTC. */
    record WeekCount(LocalDate weekStart, long count) {
    }

    private final JdbcClient jdbc;

    RequestStatistics(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public Response get() {
        return new Response(openByCategory(), createdByWeek());
    }

    private List<CategoryCount> openByCategory() {
        Map<RequestCategory, Long> counts = new EnumMap<>(RequestCategory.class);
        jdbc.sql("""
                SELECT category, count(*) AS total FROM service_requests
                WHERE status IN ('PENDING', 'IN_PROGRESS') GROUP BY category""")
                .query(row -> {
                    counts.put(RequestCategory.valueOf(row.getString("category")), row.getLong("total"));
                });
        return Arrays.stream(RequestCategory.values())
                .map(category -> new CategoryCount(category, counts.getOrDefault(category, 0L)))
                .toList();
    }

    /** The current week and the seven before it, oldest first. */
    private List<WeekCount> createdByWeek() {
        return jdbc.sql("""
                WITH this_week AS (SELECT date_trunc('week', now() AT TIME ZONE 'UTC') AS start)
                SELECT CAST(week AS date) AS week_start, count(r.id) AS total
                FROM this_week
                CROSS JOIN generate_series(start - INTERVAL '7 weeks', start, INTERVAL '1 week') AS week
                LEFT JOIN service_requests r ON date_trunc('week', r.created_at AT TIME ZONE 'UTC') = week
                GROUP BY week ORDER BY week""")
                .query((row, index) ->
                        new WeekCount(row.getObject("week_start", LocalDate.class), row.getLong("total")))
                .list();
    }
}
