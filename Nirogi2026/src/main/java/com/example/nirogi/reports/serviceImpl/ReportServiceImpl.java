package com.example.nirogi.reports.serviceImpl;


import com.example.nirogi.reports.dto.*;
import com.example.nirogi.reports.exporter.*;
import com.example.nirogi.reports.repository.ReportQueryRepository;
import com.example.nirogi.reports.service.ReportService;
import com.example.nirogi.user.entity.User;
import com.example.nirogi.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.OutputStream;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportServiceImpl implements ReportService {

    private static final String ROLE_DOCTOR = "DOCTOR";

    private static final String[] BENEFICIARY_HEADERS = {
            "S.No", "district", "facility_Name", "designation", "reference_ID", "ppp_ID",
            "name_of_Beneficiary", "age_Gender", "address", "diagnosis_Already_Known",
            "diagnosed", "sample_Sent", "report_Entered", "category"
    };

    private static final String[] CUMULATIVE_HEADERS = {
            "Sr.No", "District", "Facility Name", "Facility Type",
            "CAT I", "CAT II", "CAT III", "CAT IV", "CAT V", "CAT VI", "Total Patients",
            "Hb", "CBC", "FBS/RBS", "Serum Cholesterol", "Blood Urea", "Serum Creatinine",
            "TSH", "PSA", "PAP Smear", "Urine R/E", "Total Lab Investigations",
            "Anaemia", "Malnourished Children", "LBW", "Tuberculosis", "Carcinoma",
            "Diabetes Mellitus", "Hypertension", "Cardiac Disease", "Stroke", "Others",
            "Total Detected", "Referred"
    };

    private static final String[] USER_REPORT_HEADERS = {
            "S.No", "District", "Facility", "Doctor Name", "Username",
            "Total Screenings", "CAT I", "CAT II", "CAT III", "CAT IV", "CAT V", "CAT VI",
            "Completed", "Pending Lab", "Referred"
    };

    private final ReportQueryRepository repository;
    private final CsvReportExporter csvExporter;
    private final ExcelReportExporter excelExporter;
    private final UserRepository userRepository;


    /* ===================== Caller scoping ===================== */

    @Override
    public ReportFilterDTO scopeForCaller(ReportFilterDTO filter, String callerRole, Long callerId, boolean beneficiaryGroup) {
        if (!ROLE_DOCTOR.equals(callerRole)) {
            return filter;
        }
        if (!beneficiaryGroup) {
            throw new AccessDeniedException("Doctors may only access beneficiary reports.");
        }

        Long facilityId = userRepository.findById(callerId).map(User::getFacilityId).orElse(null);
        ReportFilterDTO scoped = filter == null ? new ReportFilterDTO() : filter;
        scoped.setFacilityId(facilityId);
        scoped.setDistrictId(null); // facilityId alone is authoritative; a stale districtId from the client would only zero out results
        return scoped;
    }


    /* ===================== Beneficiary ===================== */

    @Override
    public void writeBeneficiaryCsv(ReportFilterDTO filter, OutputStream out) {
        try (StreamingCsvReportWriter w = new StreamingCsvReportWriter(out, BENEFICIARY_HEADERS)) {
            repository.streamBeneficiaryReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.flush();
        } catch (IOException e) { throw new RuntimeException("Failed to stream beneficiary CSV", e); }
    }

    @Override
    public void writeBeneficiaryExcel(ReportFilterDTO filter, OutputStream out) {
        try (StreamingExcelReportWriter w = new StreamingExcelReportWriter("Beneficiary", BENEFICIARY_HEADERS)) {
            repository.streamBeneficiaryReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.writeTo(out);
        } catch (IOException e) { throw new RuntimeException("Failed to stream beneficiary Excel", e); }
    }


    /* ===================== Cumulative ===================== */

    @Override
    public void writeCumulativeCsv(ReportFilterDTO filter, OutputStream out) {
        writeCumulativeList(repository.getCumulativeReport(filter), "Cumulative", out, false);
    }

    @Override
    public void writeCumulativeExcel(ReportFilterDTO filter, OutputStream out) {
        writeCumulativeList(repository.getCumulativeReport(filter), "Cumulative", out, true);
    }


    /* ===================== User / doctor productivity ===================== */

    @Override
    public void writeUserReportCsv(ReportFilterDTO filter, OutputStream out) {
        try (StreamingCsvReportWriter w = new StreamingCsvReportWriter(out, USER_REPORT_HEADERS)) {
            repository.streamUserReport(filter, rs -> w.writeRow(userRow(rs)));
            w.flush();
        } catch (IOException e) { throw new RuntimeException("Failed to stream user CSV", e); }
    }

    @Override
    public void writeUserReportExcel(ReportFilterDTO filter, OutputStream out) {
        try (StreamingExcelReportWriter w = new StreamingExcelReportWriter("User Report", USER_REPORT_HEADERS)) {
            repository.streamUserReport(filter, rs -> w.writeRow(userRow(rs)));
            w.writeTo(out);
        } catch (IOException e) { throw new RuntimeException("Failed to stream user Excel", e); }
    }


    /* ===================== Income-based beneficiary ===================== */

    @Override
    public void writeIncomeBeneficiaryCsv(ReportFilterDTO filter, OutputStream out) {
        try (StreamingCsvReportWriter w = new StreamingCsvReportWriter(out, BENEFICIARY_HEADERS)) {
            repository.streamIncomeBeneficiaryReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.flush();
        } catch (IOException e) { throw new RuntimeException("Failed to stream income beneficiary CSV", e); }
    }

    @Override
    public void writeIncomeBeneficiaryExcel(ReportFilterDTO filter, OutputStream out) {
        try (StreamingExcelReportWriter w = new StreamingExcelReportWriter("Income Beneficiary", BENEFICIARY_HEADERS)) {
            repository.streamIncomeBeneficiaryReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.writeTo(out);
        } catch (IOException e) { throw new RuntimeException("Failed to stream income beneficiary Excel", e); }
    }

    @Override
    public void writeIncomeCumulativeCsv(ReportFilterDTO filter, OutputStream out) {
        writeCumulativeList(repository.getIncomeCumulativeReport(filter), "Income Cumulative", out, false);
    }

    @Override
    public void writeIncomeCumulativeExcel(ReportFilterDTO filter, OutputStream out) {
        writeCumulativeList(repository.getIncomeCumulativeReport(filter), "Income Cumulative", out, true);
    }


    /* ===================== Revisited ===================== */

    @Override
    public void writeRevisitedBeneficiaryCsv(ReportFilterDTO filter, OutputStream out) {
        try (StreamingCsvReportWriter w = new StreamingCsvReportWriter(out, BENEFICIARY_HEADERS)) {
            repository.streamRevisitedBeneficiaryReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.flush();
        } catch (IOException e) { throw new RuntimeException("Failed to stream revisited beneficiary CSV", e); }
    }

    @Override
    public void writeRevisitedBeneficiaryExcel(ReportFilterDTO filter, OutputStream out) {
        try (StreamingExcelReportWriter w = new StreamingExcelReportWriter("Revisited Beneficiary", BENEFICIARY_HEADERS)) {
            repository.streamRevisitedBeneficiaryReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.writeTo(out);
        } catch (IOException e) { throw new RuntimeException("Failed to stream revisited beneficiary Excel", e); }
    }

    @Override
    public void writeRevisitedCumulativeCsv(ReportFilterDTO filter, OutputStream out) {
        writeCumulativeList(repository.getRevisitedCumulativeReport(filter), "Revisited Cumulative", out, false);
    }

    @Override
    public void writeRevisitedCumulativeExcel(ReportFilterDTO filter, OutputStream out) {
        writeCumulativeList(repository.getRevisitedCumulativeReport(filter), "Revisited Cumulative", out, true);
    }


    /* ===================== Senior citizen 70+ ===================== */

    @Override
    public void writeSeniorCitizenCsv(ReportFilterDTO filter, OutputStream out) {
        try (StreamingCsvReportWriter w = new StreamingCsvReportWriter(out, BENEFICIARY_HEADERS)) {
            repository.streamSeniorCitizenReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.flush();
        } catch (IOException e) { throw new RuntimeException("Failed to stream senior citizen CSV", e); }
    }

    @Override
    public void writeSeniorCitizenExcel(ReportFilterDTO filter, OutputStream out) {
        try (StreamingExcelReportWriter w = new StreamingExcelReportWriter("Senior Citizen 70+", BENEFICIARY_HEADERS)) {
            repository.streamSeniorCitizenReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.writeTo(out);
        } catch (IOException e) { throw new RuntimeException("Failed to stream senior citizen Excel", e); }
    }


    /* ===================== Daily entries ===================== */

    @Override
    public void writeDailyEntriesCsv(ReportFilterDTO filter, OutputStream out) {
        try (StreamingCsvReportWriter w = new StreamingCsvReportWriter(out, BENEFICIARY_HEADERS)) {
            repository.streamDailyEntriesReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.flush();
        } catch (IOException e) { throw new RuntimeException("Failed to stream daily entries CSV", e); }
    }

    @Override
    public void writeDailyEntriesExcel(ReportFilterDTO filter, OutputStream out) {
        try (StreamingExcelReportWriter w = new StreamingExcelReportWriter("Daily Entries", BENEFICIARY_HEADERS)) {
            repository.streamDailyEntriesReport(filter, rs -> w.writeRow(beneficiaryRow(rs)));
            w.writeTo(out);
        } catch (IOException e) { throw new RuntimeException("Failed to stream daily entries Excel", e); }
    }


    /* ===================== Cumulative list helper ===================== */

    private void writeCumulativeList(List<CumulativeReportRowDTO> rows, String sheet, OutputStream out, boolean excel) {
        try {
            if (excel) {
                try (StreamingExcelReportWriter w = new StreamingExcelReportWriter(sheet, CUMULATIVE_HEADERS)) {
                    for (CumulativeReportRowDTO r : rows) w.writeRow(cumulativeRow(r));
                    w.writeTo(out);
                }
            } else {
                try (StreamingCsvReportWriter w = new StreamingCsvReportWriter(out, CUMULATIVE_HEADERS)) {
                    for (CumulativeReportRowDTO r : rows) w.writeRow(cumulativeRow(r));
                    w.flush();
                }
            }
        } catch (IOException e) { throw new RuntimeException("Failed to stream " + sheet, e); }
    }

    private static String[] beneficiaryRow(ResultSet rs) throws SQLException {
        return new String[]{
                String.valueOf(rs.getLong("serialNo")),
                nz(rs.getString("district")), nz(rs.getString("facilityName")),
                nz(rs.getString("designation")), nz(rs.getString("referenceId")),
                nz(rs.getString("pppId")), nz(rs.getString("beneficiaryName")),
                nz(rs.getString("ageGender")), nz(rs.getString("address")),
                nz(rs.getString("diagnosisAlreadyKnown")), nz(rs.getString("diagnosed")),
                nz(rs.getString("sampleSent")), nz(rs.getString("reportEntered")),
                nz(rs.getString("category"))
        };
    }

    private static String[] userRow(ResultSet rs) throws SQLException {
        return new String[]{
                String.valueOf(rs.getLong("serialNo")),
                nz(rs.getString("district")), nz(rs.getString("facilityName")),
                nz(rs.getString("doctorName")), nz(rs.getString("username")),
                String.valueOf(rs.getLong("totalScreenings")),
                String.valueOf(rs.getLong("cat1")), String.valueOf(rs.getLong("cat2")),
                String.valueOf(rs.getLong("cat3")), String.valueOf(rs.getLong("cat4")),
                String.valueOf(rs.getLong("cat5")), String.valueOf(rs.getLong("cat6")),
                String.valueOf(rs.getLong("completed")), String.valueOf(rs.getLong("pendingLab")),
                String.valueOf(rs.getLong("referred"))
        };
    }

    private static String[] cumulativeRow(CumulativeReportRowDTO r) {
        return new String[]{
                String.valueOf(r.getSerialNo()), nz(r.getDistrict()), nz(r.getFacilityName()), nz(r.getFacilityType()),
                String.valueOf(r.getCat1()), String.valueOf(r.getCat2()), String.valueOf(r.getCat3()),
                String.valueOf(r.getCat4()), String.valueOf(r.getCat5()), String.valueOf(r.getCat6()),
                String.valueOf(r.getTotalPatients()), String.valueOf(r.getHb()), String.valueOf(r.getCbc()),
                String.valueOf(r.getFbsRbs()), String.valueOf(r.getSerumCholesterol()),
                String.valueOf(r.getBloodUrea()), String.valueOf(r.getSerumCreatinine()),
                String.valueOf(r.getTsh()), String.valueOf(r.getPsa()), String.valueOf(r.getPapSmear()),
                String.valueOf(r.getUrineRe()), String.valueOf(r.getTotalLabInvestigations()),
                String.valueOf(r.getAnaemia()), String.valueOf(r.getMalnourishedChildren()),
                String.valueOf(r.getLbw()), String.valueOf(r.getTuberculosis()), String.valueOf(r.getCarcinoma()),
                String.valueOf(r.getDiabetesMellitus()), String.valueOf(r.getHypertension()),
                String.valueOf(r.getCardiacDisease()), String.valueOf(r.getStroke()), String.valueOf(r.getOthers()),
                String.valueOf(r.getTotalDetected()), String.valueOf(r.getReferred())
        };
    }

    private static String nz(String s) { return s == null ? "" : s; }


    /* ===================== Legacy byte[] variants ===================== */

    @Override @Deprecated
    public byte[] generateBeneficiaryCsv(ReportFilterDTO filter) {
        return csvExporter.exportBeneficiaryReport(repository.getBeneficiaryReport(filter));
    }

    @Override @Deprecated
    public byte[] generateBeneficiaryExcel(ReportFilterDTO filter) {
        return excelExporter.exportBeneficiaryReport(repository.getBeneficiaryReport(filter));
    }

    @Override @Deprecated
    public byte[] generateCumulativeCsv(ReportFilterDTO filter) {
        return csvExporter.exportCumulativeReport(repository.getCumulativeReport(filter));
    }

    @Override @Deprecated
    public byte[] generateCumulativeExcel(ReportFilterDTO filter) {
        return excelExporter.exportCumulativeReport(repository.getCumulativeReport(filter));
    }
}
