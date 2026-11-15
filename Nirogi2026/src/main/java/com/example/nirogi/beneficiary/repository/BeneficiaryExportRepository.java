package com.example.nirogi.beneficiary.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.ResultSet;

/**
 * Streams raw {@code beneficiary} rows for the family-list CSV export. Uses plain
 * JdbcTemplate (not the Beneficiary JPA entity) with MySQL's row-streaming fetch-size
 * trick, matching {@code ReportQueryRepository} - the table is 2+ crore rows, so this
 * must never buffer the full result set in memory.
 */
@Repository
public class BeneficiaryExportRepository {

    private static final String BASE_SELECT =
            "SELECT ppp_id AS pppId, first_name AS firstName, last_name AS lastName, gender, " +
            "father_husband_firstname AS fatherHusbandFirstname, father_husband_lastname AS fatherHusbandLastname, " +
            "mobile_no AS mobileNo, date_of_birth AS dateOfBirth, district, address, " +
            "block_town_city AS blockTownCity, ward_village AS wardVillage, income " +
            "FROM beneficiary WHERE district = ? ";

    private final JdbcTemplate jdbcTemplate;

    public BeneficiaryExportRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * @param districtName exact match against {@code beneficiary.district} - this column
     *                      is free text synced from the external PPP feed (not FK'd to the
     *                      district master table), so the caller must resolve the district
     *                      master row's {@code name} first and pass it verbatim.
     * @param incomeBand    UPTO_1_8L | ABOVE_1_8_TO_3L | OVERALL (any other value == no filter)
     */
    public void streamFamilyList(String districtName, String incomeBand, RowCallbackHandler handler) {
        StringBuilder sql = new StringBuilder(BASE_SELECT);

        if ("UPTO_1_8L".equals(incomeBand)) {
            sql.append("AND income >= 0 AND income <= 180000 ");
        } else if ("ABOVE_1_8_TO_3L".equals(incomeBand)) {
            sql.append("AND income > 180000 AND income <= 300000 ");
        }
        // OVERALL (or anything else): no income predicate.

        sql.append("ORDER BY id");
        String finalSql = sql.toString();

        jdbcTemplate.query(con -> {
            PreparedStatement ps = con.prepareStatement(finalSql, ResultSet.TYPE_FORWARD_ONLY, ResultSet.CONCUR_READ_ONLY);
            ps.setFetchSize(Integer.MIN_VALUE);
            ps.setFetchDirection(ResultSet.FETCH_FORWARD);
            ps.setObject(1, districtName);
            return ps;
        }, handler);
    }
}
