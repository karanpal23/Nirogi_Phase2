package com.example.nirogi.reports.repository;

import com.example.nirogi.reports.dto.BeneficiaryReportRowDTO;
import com.example.nirogi.reports.dto.CumulativeReportRowDTO;
import com.example.nirogi.reports.dto.ReportFilterDTO;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

@Repository
public class ReportQueryRepository {

    /* ===================== Base SQL fragments ===================== */

    private static final String BENEFICIARY_BASE =
            "SELECT " +
            "ROW_NUMBER() OVER(ORDER BY sr.id) AS serialNo, " +
            "d.name AS district, " +
            "f.name AS facilityName, " +
            "'Doctor' AS designation, " +
            "sr.reference_id AS referenceId, " +
            "b.ppp_id AS pppId, " +
            "CONCAT(b.first_name, ' ', b.last_name) AS beneficiaryName, " +
            "CONCAT(b.age, ' yr ', b.gender) AS ageGender, " +
            "b.address AS address, " +
            "COALESCE(sci.other_diagnosis, 'No') AS diagnosisAlreadyKnown, " +
            "COALESCE(sci.diagnosis_code, 'undefined') AS diagnosed, " +
            "CASE WHEN lw.sent_at IS NOT NULL THEN 'Yes' ELSE 'No' END AS sampleSent, " +
            "CASE WHEN lw.received_at IS NOT NULL THEN 'Yes' ELSE 'No' END AS reportEntered, " +
            "sr.screening_category AS category " +
            "FROM screening_record sr " +
            "JOIN beneficiary b ON sr.beneficiary_id = b.id " +
            "LEFT JOIN screening_clinical_indicator sci ON sci.screening_record_id = sr.id " +
            "LEFT JOIN lab_workflow lw ON lw.screening_record_id = sr.id " +
            "LEFT JOIN facility f ON sr.facility_id = f.id " +
            "LEFT JOIN district d ON sr.district_id = d.id ";

    /** Cumulative base — includes beneficiary join so income/revisited filters work. */
    private static final String CUMULATIVE_BASE =
            "SELECT " +
            "ROW_NUMBER() OVER(ORDER BY d.name) AS serialNo, " +
            "d.name AS district, " +
            "f.name AS facilityName, " +
            "ft.name AS facilityType, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT1' THEN 1 ELSE 0 END) AS cat1, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT2' THEN 1 ELSE 0 END) AS cat2, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT3' THEN 1 ELSE 0 END) AS cat3, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT4' THEN 1 ELSE 0 END) AS cat4, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT5' THEN 1 ELSE 0 END) AS cat5, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT6' THEN 1 ELSE 0 END) AS cat6, " +
            "COUNT(sr.id) AS totalPatients, " +
            "SUM(CASE WHEN slt.test_code = 'HB' THEN 1 ELSE 0 END) AS hb, " +
            "SUM(CASE WHEN slt.test_code = 'CBC' THEN 1 ELSE 0 END) AS cbc, " +
            "SUM(CASE WHEN slt.test_code IN ('FBS', 'RBS') THEN 1 ELSE 0 END) AS fbsRbs, " +
            "SUM(CASE WHEN slt.test_code = 'SERUM_CHOLESTEROL' THEN 1 ELSE 0 END) AS serumCholesterol, " +
            "SUM(CASE WHEN slt.test_code = 'BLOOD_UREA' THEN 1 ELSE 0 END) AS bloodUrea, " +
            "SUM(CASE WHEN slt.test_code = 'SERUM_CREATININE' THEN 1 ELSE 0 END) AS serumCreatinine, " +
            "SUM(CASE WHEN slt.test_code = 'TSH' THEN 1 ELSE 0 END) AS tsh, " +
            "SUM(CASE WHEN slt.test_code = 'PSA' THEN 1 ELSE 0 END) AS psa, " +
            "SUM(CASE WHEN slt.test_code = 'PAP_SMEAR' THEN 1 ELSE 0 END) AS papSmear, " +
            "SUM(CASE WHEN slt.test_code = 'URINE_RE' THEN 1 ELSE 0 END) AS urineRe, " +
            "COUNT(slt.id) AS totalLabInvestigations, " +
            "SUM(CASE WHEN sci.anemia_flag = true THEN 1 ELSE 0 END) AS anaemia, " +
            "SUM(CASE WHEN sci.malnourishment_flag = true THEN 1 ELSE 0 END) AS malnourishedChildren, " +
            "SUM(CASE WHEN sci.low_birth_weight_flag = true THEN 1 ELSE 0 END) AS lbw, " +
            "SUM(CASE WHEN sci.tuberculosis_flag = true THEN 1 ELSE 0 END) AS tuberculosis, " +
            "SUM(CASE WHEN sci.carcinoma_flag = true THEN 1 ELSE 0 END) AS carcinoma, " +
            "SUM(CASE WHEN sci.diabetes_flag = true THEN 1 ELSE 0 END) AS diabetesMellitus, " +
            "SUM(CASE WHEN sci.hypertension_flag = true THEN 1 ELSE 0 END) AS hypertension, " +
            "SUM(CASE WHEN sci.cardiac_disease_flag = true THEN 1 ELSE 0 END) AS cardiacDisease, " +
            "SUM(CASE WHEN sci.stroke_flag = true THEN 1 ELSE 0 END) AS stroke, " +
            "SUM(CASE WHEN sci.other_diagnosis IS NOT NULL THEN 1 ELSE 0 END) AS others, " +
            "COUNT(sci.id) AS totalDetected, " +
            "0 AS referred " +
            "FROM screening_record sr " +
            "JOIN beneficiary b ON sr.beneficiary_id = b.id " +
            "LEFT JOIN screening_clinical_indicator sci ON sci.screening_record_id = sr.id " +
            "LEFT JOIN screening_lab_order slo ON slo.screening_record_id = sr.id " +
            "LEFT JOIN screening_lab_test slt ON slt.lab_order_id = slo.id " +
            "LEFT JOIN facility f ON sr.facility_id = f.id " +
            "LEFT JOIN facility_type ft ON f.facility_type_id = ft.id " +
            "LEFT JOIN district d ON sr.district_id = d.id ";

    private static final String CUMULATIVE_GROUP_BY = " GROUP BY d.name, f.name, ft.name";

    private static final String USER_REPORT_BASE =
            "SELECT " +
            "ROW_NUMBER() OVER(ORDER BY u.first_name, u.last_name) AS serialNo, " +
            "d.name AS district, " +
            "f.name AS facilityName, " +
            "CONCAT(u.first_name, ' ', u.last_name) AS doctorName, " +
            "u.username AS username, " +
            "COUNT(sr.id) AS totalScreenings, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT1' THEN 1 ELSE 0 END) AS cat1, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT2' THEN 1 ELSE 0 END) AS cat2, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT3' THEN 1 ELSE 0 END) AS cat3, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT4' THEN 1 ELSE 0 END) AS cat4, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT5' THEN 1 ELSE 0 END) AS cat5, " +
            "SUM(CASE WHEN sr.screening_category = 'CAT6' THEN 1 ELSE 0 END) AS cat6, " +
            "SUM(CASE WHEN sr.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed, " +
            "SUM(CASE WHEN sr.status = 'PENDING_LAB' THEN 1 ELSE 0 END) AS pendingLab, " +
            "SUM(CASE WHEN sr.status = 'REFERRED' THEN 1 ELSE 0 END) AS referred " +
            "FROM screening_record sr " +
            "JOIN users u ON sr.doctor_id = u.id " +
            "LEFT JOIN facility f ON sr.facility_id = f.id " +
            "LEFT JOIN district d ON sr.district_id = d.id ";

    private static final String USER_REPORT_GROUP_BY =
            " GROUP BY u.id, u.first_name, u.last_name, u.username, d.name, f.name";

    private final JdbcTemplate jdbcTemplate;

    public ReportQueryRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /* ===================== WHERE clause builders ===================== */

    private String buildWhere(ReportFilterDTO filter, List<Object> params) {
        StringBuilder where = new StringBuilder(" WHERE sr.created_at BETWEEN ? AND ? ");
        params.add(filter.getFromDate());
        params.add(filter.getToDate());
        if (filter.getDistrictId() != null) { where.append("AND sr.district_id = ? "); params.add(filter.getDistrictId()); }
        if (filter.getFacilityId() != null) { where.append("AND sr.facility_id = ? "); params.add(filter.getFacilityId()); }
        if (filter.getCategory() != null && !filter.getCategory().trim().isEmpty()) { where.append("AND sr.screening_category = ? "); params.add(filter.getCategory().trim()); }
        if (filter.getStatus() != null && !filter.getStatus().trim().isEmpty()) { where.append("AND sr.status = ? "); params.add(filter.getStatus().trim()); }
        if (filter.getDiagnosis() != null && !filter.getDiagnosis().trim().isEmpty()) { where.append("AND sci.diagnosis_code = ? "); params.add(filter.getDiagnosis().trim()); }
        return where.toString();
    }

    private String buildIncomeWhere(ReportFilterDTO filter, List<Object> params) {
        return buildWhere(filter, params) + "AND b.ppp_id IS NOT NULL AND b.ppp_id <> '' ";
    }

    private String buildRevisitedWhere(ReportFilterDTO filter, List<Object> params) {
        return buildWhere(filter, params) +
               "AND sr.beneficiary_id IN (SELECT beneficiary_id FROM screening_record GROUP BY beneficiary_id HAVING COUNT(*) > 1) ";
    }

    private String buildSeniorCitizenWhere(ReportFilterDTO filter, List<Object> params) {
        return buildWhere(filter, params) + "AND b.age >= 70 ";
    }

    /** Daily entries ignores the date range (always "today") but still honors district/facility/category/status. */
    private String buildDailyWhere(ReportFilterDTO filter, List<Object> params) {
        StringBuilder where = new StringBuilder(" WHERE DATE(sr.created_at) = CURDATE() ");
        if (filter.getDistrictId() != null) { where.append("AND sr.district_id = ? "); params.add(filter.getDistrictId()); }
        if (filter.getFacilityId() != null) { where.append("AND sr.facility_id = ? "); params.add(filter.getFacilityId()); }
        if (filter.getCategory() != null && !filter.getCategory().trim().isEmpty()) { where.append("AND sr.screening_category = ? "); params.add(filter.getCategory().trim()); }
        if (filter.getStatus() != null && !filter.getStatus().trim().isEmpty()) { where.append("AND sr.status = ? "); params.add(filter.getStatus().trim()); }
        return where.toString();
    }

    /* ===================== Streaming helper ===================== */

    private void stream(String sql, List<Object> params, RowCallbackHandler handler) {
        jdbcTemplate.query(con -> {
            PreparedStatement ps = con.prepareStatement(sql, ResultSet.TYPE_FORWARD_ONLY, ResultSet.CONCUR_READ_ONLY);
            ps.setFetchSize(Integer.MIN_VALUE);
            ps.setFetchDirection(ResultSet.FETCH_FORWARD);
            for (int i = 0; i < params.size(); i++) ps.setObject(i + 1, params.get(i));
            return ps;
        }, handler);
    }

    /* ===================== Public streaming methods ===================== */

    public void streamBeneficiaryReport(ReportFilterDTO filter, RowCallbackHandler handler) {
        List<Object> params = new ArrayList<>();
        stream(BENEFICIARY_BASE + buildWhere(filter, params), params, handler);
    }

    public void streamIncomeBeneficiaryReport(ReportFilterDTO filter, RowCallbackHandler handler) {
        List<Object> params = new ArrayList<>();
        stream(BENEFICIARY_BASE + buildIncomeWhere(filter, params), params, handler);
    }

    public void streamRevisitedBeneficiaryReport(ReportFilterDTO filter, RowCallbackHandler handler) {
        List<Object> params = new ArrayList<>();
        stream(BENEFICIARY_BASE + buildRevisitedWhere(filter, params), params, handler);
    }

    public void streamSeniorCitizenReport(ReportFilterDTO filter, RowCallbackHandler handler) {
        List<Object> params = new ArrayList<>();
        stream(BENEFICIARY_BASE + buildSeniorCitizenWhere(filter, params), params, handler);
    }

    public void streamDailyEntriesReport(ReportFilterDTO filter, RowCallbackHandler handler) {
        List<Object> params = new ArrayList<>();
        stream(BENEFICIARY_BASE + buildDailyWhere(filter, params), params, handler);
    }

    public void streamUserReport(ReportFilterDTO filter, RowCallbackHandler handler) {
        List<Object> params = new ArrayList<>();
        stream(USER_REPORT_BASE + buildWhere(filter, params) + USER_REPORT_GROUP_BY, params, handler);
    }

    /* ===================== Cumulative list methods ===================== */

    public List<CumulativeReportRowDTO> getCumulativeReport(ReportFilterDTO filter) {
        List<Object> params = new ArrayList<>();
        return jdbcTemplate.query(CUMULATIVE_BASE + buildWhere(filter, params) + CUMULATIVE_GROUP_BY, params.toArray(), this::mapCumulative);
    }

    public List<CumulativeReportRowDTO> getIncomeCumulativeReport(ReportFilterDTO filter) {
        List<Object> params = new ArrayList<>();
        return jdbcTemplate.query(CUMULATIVE_BASE + buildIncomeWhere(filter, params) + CUMULATIVE_GROUP_BY, params.toArray(), this::mapCumulative);
    }

    public List<CumulativeReportRowDTO> getRevisitedCumulativeReport(ReportFilterDTO filter) {
        List<Object> params = new ArrayList<>();
        return jdbcTemplate.query(CUMULATIVE_BASE + buildRevisitedWhere(filter, params) + CUMULATIVE_GROUP_BY, params.toArray(), this::mapCumulative);
    }

    /* ===================== Legacy buffered methods ===================== */

    public List<BeneficiaryReportRowDTO> getBeneficiaryReport(ReportFilterDTO filter) {
        List<Object> params = new ArrayList<>();
        return jdbcTemplate.query(BENEFICIARY_BASE + buildWhere(filter, params), params.toArray(),
                (rs, rowNum) -> mapBeneficiary(rs));
    }

    /* ===================== Row mappers ===================== */

    private BeneficiaryReportRowDTO mapBeneficiary(ResultSet rs) throws SQLException {
        return BeneficiaryReportRowDTO.builder()
                .serialNo(rs.getLong("serialNo")).district(rs.getString("district"))
                .facilityName(rs.getString("facilityName")).designation(rs.getString("designation"))
                .referenceId(rs.getString("referenceId")).pppId(rs.getString("pppId"))
                .beneficiaryName(rs.getString("beneficiaryName")).ageGender(rs.getString("ageGender"))
                .address(rs.getString("address")).diagnosisAlreadyKnown(rs.getString("diagnosisAlreadyKnown"))
                .diagnosed(rs.getString("diagnosed")).sampleSent(rs.getString("sampleSent"))
                .reportEntered(rs.getString("reportEntered")).category(rs.getString("category"))
                .build();
    }

    private CumulativeReportRowDTO mapCumulative(ResultSet rs, int rowNum) throws SQLException {
        return CumulativeReportRowDTO.builder()
                .serialNo(rs.getLong("serialNo")).district(rs.getString("district"))
                .facilityName(rs.getString("facilityName")).facilityType(rs.getString("facilityType"))
                .cat1(rs.getLong("cat1")).cat2(rs.getLong("cat2")).cat3(rs.getLong("cat3"))
                .cat4(rs.getLong("cat4")).cat5(rs.getLong("cat5")).cat6(rs.getLong("cat6"))
                .totalPatients(rs.getLong("totalPatients"))
                .hb(rs.getLong("hb")).cbc(rs.getLong("cbc")).fbsRbs(rs.getLong("fbsRbs"))
                .serumCholesterol(rs.getLong("serumCholesterol")).bloodUrea(rs.getLong("bloodUrea"))
                .serumCreatinine(rs.getLong("serumCreatinine")).tsh(rs.getLong("tsh"))
                .psa(rs.getLong("psa")).papSmear(rs.getLong("papSmear")).urineRe(rs.getLong("urineRe"))
                .totalLabInvestigations(rs.getLong("totalLabInvestigations"))
                .anaemia(rs.getLong("anaemia")).malnourishedChildren(rs.getLong("malnourishedChildren"))
                .lbw(rs.getLong("lbw")).tuberculosis(rs.getLong("tuberculosis"))
                .carcinoma(rs.getLong("carcinoma")).diabetesMellitus(rs.getLong("diabetesMellitus"))
                .hypertension(rs.getLong("hypertension")).cardiacDisease(rs.getLong("cardiacDisease"))
                .stroke(rs.getLong("stroke")).others(rs.getLong("others"))
                .totalDetected(rs.getLong("totalDetected")).referred(rs.getLong("referred"))
                .build();
    }

    private static String nz(String s) { return s == null ? "" : s; }
}
