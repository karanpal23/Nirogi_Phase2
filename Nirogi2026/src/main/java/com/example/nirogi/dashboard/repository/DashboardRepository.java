package com.example.nirogi.dashboard.repository;

import com.example.nirogi.screening.entity.ScreeningRecord;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Read-only aggregation queries that power the dashboard summary.
 *
 * <p>Design notes per the dashboard rules:</p>
 * <ul>
 *   <li>Extends bare {@link Repository} (not JpaRepository) so no findAll / SELECT * is exposed.</li>
 *   <li>Every query is a GROUP BY projection - it returns counts, never rows.</li>
 *   <li>Each query is a single index-assisted scan; results are tiny and bounded.</li>
 *   <li>Native list queries are capped with an explicit LIMIT to bound payload size.</li>
 * </ul>
 */
public interface DashboardRepository extends Repository<ScreeningRecord, Long> {

    /**
     * Status breakdown in ONE pass. The service derives total / pendingLab /
     * completed / referred from this single result set instead of issuing four
     * separate COUNT queries.
     *
     * <p>{@code districtId} / {@code doctorId} scope the result for NODAL_OFFICER /
     * DOCTOR callers; pass both {@code null} for the unscoped (SUPERADMIN/ADMIN) view.</p>
     */
    @Query("SELECT s.status AS status, COUNT(s) AS count " +
           "FROM ScreeningRecord s " +
           "WHERE (:districtId IS NULL OR s.districtId = :districtId) " +
           "AND (:doctorId IS NULL OR s.doctorId = :doctorId) " +
           "GROUP BY s.status")
    List<DashboardProjections.StatusCountView> countByStatus(
            @Param("districtId") Long districtId, @Param("doctorId") Long doctorId);

    /** Count per screening category (CAT1..CAT6), scoped as above. */
    @Query("SELECT s.screeningCategory AS category, COUNT(s) AS count " +
           "FROM ScreeningRecord s " +
           "WHERE s.screeningCategory IS NOT NULL " +
           "AND (:districtId IS NULL OR s.districtId = :districtId) " +
           "AND (:doctorId IS NULL OR s.doctorId = :doctorId) " +
           "GROUP BY s.screeningCategory")
    List<DashboardProjections.CategoryCountView> countByCategory(
            @Param("districtId") Long districtId, @Param("doctorId") Long doctorId);

    /** Top districts by screening volume (native join to the district master), scoped as above. */
    @Query(value =
            "SELECT d.name AS district, COUNT(*) AS count " +
            "FROM screening_record s " +
            "JOIN district d ON d.id = s.district_id " +
            "WHERE (:districtId IS NULL OR s.district_id = :districtId) " +
            "AND (:doctorId IS NULL OR s.doctor_id = :doctorId) " +
            "GROUP BY d.name " +
            "ORDER BY count DESC " +
            "LIMIT :limit",
            nativeQuery = true)
    List<DashboardProjections.DistrictCountView> topDistricts(
            @Param("districtId") Long districtId, @Param("doctorId") Long doctorId, @Param("limit") int limit);

    /**
     * Screenings grouped by (district, category) in one pass - powers the combined
     * "categories per district" panel. Scoped like the other queries; ordered by
     * district so the aggregator can fold rows into per-district maps in a single
     * sweep. LIMIT is applied on district groups after aggregation in Java (the SQL
     * cap here is a safety upper bound over the raw grouped rows).
     */
    @Query(value =
            "SELECT d.name AS district, s.screening_category AS category, COUNT(*) AS count " +
            "FROM screening_record s " +
            "JOIN district d ON d.id = s.district_id " +
            "WHERE s.screening_category IS NOT NULL " +
            "AND (:districtId IS NULL OR s.district_id = :districtId) " +
            "AND (:doctorId IS NULL OR s.doctor_id = :doctorId) " +
            "GROUP BY d.name, s.screening_category",
            nativeQuery = true)
    List<DashboardProjections.DistrictCategoryCountView> categoriesByDistrict(
            @Param("districtId") Long districtId, @Param("doctorId") Long doctorId);

    /**
     * Pending-lab screening counts per district within an optional time window. Pass
     * {@code since = null} for "overall" (no lower bound); otherwise every screening
     * whose {@code screening_date} is at or after {@code since} counts. Uses the
     * status + date indexes on {@code screening_record}.
     */
    @Query(value =
            "SELECT d.name AS district, COUNT(*) AS count " +
            "FROM screening_record s " +
            "JOIN district d ON d.id = s.district_id " +
            "WHERE s.status = 'PENDING_LAB' " +
            "AND (:since IS NULL OR s.screening_date >= :since) " +
            "AND (:districtId IS NULL OR s.district_id = :districtId) " +
            "AND (:doctorId IS NULL OR s.doctor_id = :doctorId) " +
            "GROUP BY d.name " +
            "ORDER BY count DESC " +
            "LIMIT :limit",
            nativeQuery = true)
    List<DashboardProjections.DistrictCountView> pendingLabByDistrict(
            @Param("since") LocalDateTime since,
            @Param("districtId") Long districtId,
            @Param("doctorId") Long doctorId,
            @Param("limit") int limit);

    /**
     * Daily screening counts for the last 30 days, scoped as above. Each row is one
     * calendar day (yyyy-MM-dd) with its screening count. Days with zero screenings
     * are absent - the aggregator zero-fills them.
     */
    @Query(value =
            "SELECT CAST(s.screening_date AS DATE) AS day, COUNT(*) AS count " +
            "FROM screening_record s " +
            "WHERE s.screening_date >= :since " +
            "AND (:districtId IS NULL OR s.district_id = :districtId) " +
            "AND (:doctorId IS NULL OR s.doctor_id = :doctorId) " +
            "GROUP BY CAST(s.screening_date AS DATE) " +
            "ORDER BY day",
            nativeQuery = true)
    List<DashboardProjections.DailyTrendView> dailyTrend(
            @Param("since") LocalDateTime since,
            @Param("districtId") Long districtId,
            @Param("doctorId") Long doctorId);

    /** Top diagnoses by occurrence (native, from the indexed diagnosis_code column), scoped as above. */
    @Query(value =
            "SELECT i.diagnosis_code AS diagnosis, COUNT(*) AS count " +
            "FROM screening_clinical_indicator i " +
            "JOIN screening_record s ON s.id = i.screening_record_id " +
            "WHERE i.diagnosis_code IS NOT NULL AND i.diagnosis_code <> '' " +
            "AND (:districtId IS NULL OR s.district_id = :districtId) " +
            "AND (:doctorId IS NULL OR s.doctor_id = :doctorId) " +
            "GROUP BY i.diagnosis_code " +
            "ORDER BY count DESC " +
            "LIMIT :limit",
            nativeQuery = true)
    List<DashboardProjections.DiagnosisCountView> topDiagnoses(
            @Param("districtId") Long districtId, @Param("doctorId") Long doctorId, @Param("limit") int limit);

    /** Per-doctor productivity: completed vs pending-lab screening counts, scoped as above. */
    @Query(value =
            "SELECT CONCAT(u.first_name, ' ', COALESCE(u.last_name, '')) AS doctorName, " +
            "       CAST(SUM(CASE WHEN s.status = 'COMPLETED'   THEN 1 ELSE 0 END) AS SIGNED) AS completed, " +
            "       CAST(SUM(CASE WHEN s.status = 'PENDING_LAB' THEN 1 ELSE 0 END) AS SIGNED) AS pendingLab " +
            "FROM screening_record s " +
            "JOIN users u ON u.id = s.doctor_id " +
            "WHERE (:districtId IS NULL OR s.district_id = :districtId) " +
            "AND (:doctorId IS NULL OR s.doctor_id = :doctorId) " +
            "GROUP BY u.id, u.first_name, u.last_name " +
            "ORDER BY completed DESC " +
            "LIMIT :limit",
            nativeQuery = true)
    List<DashboardProjections.DoctorProductivityView> doctorProductivity(
            @Param("districtId") Long districtId, @Param("doctorId") Long doctorId, @Param("limit") int limit);

    /**
     * The whole screening pipeline sliced by the beneficiary's PPP income band, in ONE
     * pass - status split plus the two cohort counts the status stats can't show
     * (revisited beneficiaries, senior citizens 70+). The caller derives the OVERALL
     * bucket by summing the rows, so a single query serves all four filter chips.
     *
     * <p>Definitions are deliberately identical to the Reports module so a number here
     * reconciles with the row count of the report a user downloads:</p>
     * <ul>
     *   <li><b>Income bands</b> use the same thresholds as the family-list export
     *       ({@code BeneficiaryExportRepository}): &le;1.8L, 1.8L-3L, &gt;3L.</li>
     *   <li><b>revisited</b> matches {@code ReportQueryRepository.buildRevisitedWhere} -
     *       every screening of a beneficiary who has more than one screening (so the
     *       first visit counts too), and the "more than one" is evaluated program-wide,
     *       not within the caller's scope.</li>
     *   <li><b>seniors70Plus</b> matches {@code buildSeniorCitizenWhere} - {@code age >= 70}
     *       off the beneficiary record (not derived from date_of_birth).</li>
     * </ul>
     *
     * <p>{@code beneficiary} is LEFT JOINed so a screening whose beneficiary row is
     * missing still lands in UNKNOWN and OVERALL keeps reconciling with
     * {@link #countByStatus}. Result is at most 4 rows.</p>
     */
    @Query(value =
            "SELECT " +
            "  CASE " +
            "    WHEN b.income IS NULL      THEN 'UNKNOWN' " +
            "    WHEN b.income <= 180000    THEN 'UPTO_1_8L' " +
            "    WHEN b.income <= 300000    THEN 'ABOVE_1_8_TO_3L' " +
            "    ELSE 'ABOVE_3L' " +
            "  END AS band, " +
            "  CAST(COUNT(*) AS SIGNED) AS total, " +
            "  CAST(SUM(CASE WHEN sr.status = 'COMPLETED'   THEN 1 ELSE 0 END) AS SIGNED) AS completed, " +
            "  CAST(SUM(CASE WHEN sr.status = 'PENDING_LAB' THEN 1 ELSE 0 END) AS SIGNED) AS pendingLab, " +
            "  CAST(SUM(CASE WHEN sr.status = 'REFERRED'    THEN 1 ELSE 0 END) AS SIGNED) AS referred, " +
            "  CAST(SUM(CASE WHEN rv.beneficiary_id IS NOT NULL THEN 1 ELSE 0 END) AS SIGNED) AS revisited, " +
            "  CAST(SUM(CASE WHEN b.age >= 70 THEN 1 ELSE 0 END) AS SIGNED) AS seniors70Plus " +
            "FROM screening_record sr " +
            "LEFT JOIN beneficiary b ON b.id = sr.beneficiary_id " +
            "LEFT JOIN (SELECT beneficiary_id FROM screening_record " +
            "           GROUP BY beneficiary_id HAVING COUNT(*) > 1) rv " +
            "       ON rv.beneficiary_id = sr.beneficiary_id " +
            "WHERE (:districtId IS NULL OR sr.district_id = :districtId) " +
            "AND (:doctorId IS NULL OR sr.doctor_id = :doctorId) " +
            "GROUP BY band",
            nativeQuery = true)
    List<DashboardProjections.IncomePipelineView> pipelineByIncomeBand(
            @Param("districtId") Long districtId, @Param("doctorId") Long doctorId);
}
