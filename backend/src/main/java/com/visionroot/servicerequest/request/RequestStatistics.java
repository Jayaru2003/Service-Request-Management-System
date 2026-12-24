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

    record Response(List<CategoryCount> openByCategory, List<DayCount> createdByDay,
            List<WeekCount> createdByWeek, List<MonthCount> createdByMonth) {
    }

    record CategoryCount(RequestCategory category, long count) {
    }

    /** Days are in UTC. */
    record DayCount(LocalDate date, long count) {
    }

    /** Weeks start on Monday, in UTC. */
    record WeekCount(LocalDate weekStart, long count) {
    }

    /** Months start on the first, in UTC. */
    record MonthCount(LocalDate monthStart, long count) {
    }

    private interface PeriodCount<T> {
        T of(LocalDate start, long count);
    }

    private final JdbcClient jdbc;

    RequestStatistics(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public Response get() {
        return new Response(openByCategory(),
                createdBy("day", 7, DayCount::new),
                createdBy("week", 8, WeekCount::new),
                createdBy("month", 12, MonthCount::new));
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

    /** The current day, week or month and the ones before it, oldest first. */
    private <T> List<T> createdBy(String unit, int periods, PeriodCount<T> result) {
        return jdbc.sql("""
                WITH this_period AS (SELECT date_trunc(:unit, now() AT TIME ZONE 'UTC') AS start)
                SELECT CAST(period AS date) AS period_start, count(r.id) AS total
                FROM this_period
                CROSS JOIN generate_series(start - CAST(:range AS interval), start, CAST(:step AS interval)) AS period
                LEFT JOIN service_requests r ON date_trunc(:unit, r.created_at AT TIME ZONE 'UTC') = period
                GROUP BY period ORDER BY period""")
                .param("unit", unit)
                .param("range", (periods - 1) + " " + unit)
                .param("step", "1 " + unit)
                .query((row, index) ->
                        result.of(row.getObject("period_start", LocalDate.class), row.getLong("total")))
                .list();
    }
}
