package com.example.nirogi.screening.repository;

import com.example.nirogi.screening.dto.LabQueueItemDTO;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/**
 * Read model for the lab queue. A single grouped native query joins the order to its
 * screening, beneficiary, workflow (for the due date) and tests (GROUP_CONCAT of test
 * codes), so the queue is one round trip rather than N+1 per order.
 */
@Repository
public class LabQueueRepository {

    private static final String PENDING_QUEUE_SQL =
            "SELECT o.reference_id            AS referenceId, " +
            "       b.member_id               AS memberId, " +
            "       CONCAT(b.first_name, ' ', COALESCE(b.last_name, '')) AS patientName, " +
            "       sr.screening_category     AS category, " +
            "       GROUP_CONCAT(DISTINCT t.test_code) AS tests, " +
            "       o.ordered_at              AS orderedAt, " +
            "       w.due_date                AS dueAt, " +
            "       o.status                  AS status " +
            "FROM screening_lab_order o " +
            "JOIN screening_record sr ON sr.id = o.screening_record_id " +
            "JOIN beneficiary b       ON b.id = sr.beneficiary_id " +
            "LEFT JOIN screening_lab_test t ON t.lab_order_id = o.id " +
            "LEFT JOIN lab_workflow w ON w.screening_record_id = sr.id " +
            "WHERE o.status IN ('ORDERED', 'PARTIAL_COMPLETED') " +
            "GROUP BY o.id, o.reference_id, b.member_id, b.first_name, b.last_name, " +
            "         sr.screening_category, o.ordered_at, w.due_date, o.status " +
            "ORDER BY w.due_date ASC";

    private final JdbcTemplate jdbcTemplate;

    public LabQueueRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<LabQueueItemDTO> findPendingQueue() {
        LocalDateTime now = LocalDateTime.now();

        return jdbcTemplate.query(PENDING_QUEUE_SQL, (rs, rowNum) -> {

            Timestamp due = rs.getTimestamp("dueAt");
            LocalDateTime dueAt = due == null ? null : due.toLocalDateTime();

            Timestamp ordered = rs.getTimestamp("orderedAt");

            String testsCsv = rs.getString("tests");
            List<String> tests = (testsCsv == null || testsCsv.isEmpty())
                    ? Collections.emptyList()
                    : new ArrayList<>(Arrays.asList(testsCsv.split(",")));

            return LabQueueItemDTO.builder()
                    .referenceId(rs.getString("referenceId"))
                    .memberId(rs.getString("memberId"))
                    .patientName(rs.getString("patientName"))
                    .category(rs.getString("category"))
                    .tests(tests)
                    .orderedAt(ordered == null ? null : ordered.toLocalDateTime().toString())
                    .dueAt(dueAt == null ? null : dueAt.toString())
                    .status(rs.getString("status"))
                    .overdue(dueAt != null && dueAt.isBefore(now))
                    .build();
        });
    }
}
