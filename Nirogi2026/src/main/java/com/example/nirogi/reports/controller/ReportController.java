package com.example.nirogi.reports.controller;


import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.reports.dto.ReportFilterDTO;
import com.example.nirogi.reports.service.ReportService;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

/**
 * DOCTOR is restricted to beneficiary-group reports (beneficiary, income-beneficiary,
 * revisited-beneficiary, senior-citizen, daily-entries), forced onto their own facility;
 * cumulative and user/productivity reports are SUPERADMIN/ADMIN/NODAL_OFFICER only. See
 * {@link ReportService#scopeForCaller}, called eagerly here (before the streaming body
 * starts) so a denied request still gets a clean 403 instead of a truncated download.
 */
@RestController
@RequestMapping("/reports")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('SUPERADMIN','ADMIN','DOCTOR','NODAL_OFFICER')")
public class ReportController {

    private static final String XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private final ReportService reportService;


    /* ===================== Beneficiary ===================== */

    @PostMapping("/beneficiary/csv")
    public ResponseEntity<StreamingResponseBody> beneficiaryCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("beneficiary-report.csv", "text/csv",
                out -> reportService.writeBeneficiaryCsv(scoped, out));
    }

    @PostMapping("/beneficiary/excel")
    public ResponseEntity<StreamingResponseBody> beneficiaryExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("beneficiary-report.xlsx", XLSX,
                out -> reportService.writeBeneficiaryExcel(scoped, out));
    }


    /* ===================== Cumulative ===================== */

    @PostMapping("/cumulative/csv")
    public ResponseEntity<StreamingResponseBody> cumulativeCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, false);
        return attachment("cumulative-report.csv", "text/csv",
                out -> reportService.writeCumulativeCsv(scoped, out));
    }

    @PostMapping("/cumulative/excel")
    public ResponseEntity<StreamingResponseBody> cumulativeExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, false);
        return attachment("cumulative-report.xlsx", XLSX,
                out -> reportService.writeCumulativeExcel(scoped, out));
    }


    /* ===================== User / doctor productivity ===================== */

    @PostMapping("/user/csv")
    public ResponseEntity<StreamingResponseBody> userReportCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, false);
        return attachment("user-report.csv", "text/csv",
                out -> reportService.writeUserReportCsv(scoped, out));
    }

    @PostMapping("/user/excel")
    public ResponseEntity<StreamingResponseBody> userReportExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, false);
        return attachment("user-report.xlsx", XLSX,
                out -> reportService.writeUserReportExcel(scoped, out));
    }


    /* ===================== Income-based beneficiary ===================== */

    @PostMapping("/income-beneficiary/csv")
    public ResponseEntity<StreamingResponseBody> incomeBeneficiaryCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("income-beneficiary-report.csv", "text/csv",
                out -> reportService.writeIncomeBeneficiaryCsv(scoped, out));
    }

    @PostMapping("/income-beneficiary/excel")
    public ResponseEntity<StreamingResponseBody> incomeBeneficiaryExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("income-beneficiary-report.xlsx", XLSX,
                out -> reportService.writeIncomeBeneficiaryExcel(scoped, out));
    }

    @PostMapping("/income-cumulative/csv")
    public ResponseEntity<StreamingResponseBody> incomeCumulativeCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, false);
        return attachment("income-cumulative-report.csv", "text/csv",
                out -> reportService.writeIncomeCumulativeCsv(scoped, out));
    }

    @PostMapping("/income-cumulative/excel")
    public ResponseEntity<StreamingResponseBody> incomeCumulativeExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, false);
        return attachment("income-cumulative-report.xlsx", XLSX,
                out -> reportService.writeIncomeCumulativeExcel(scoped, out));
    }


    /* ===================== Revisited ===================== */

    @PostMapping("/revisited-beneficiary/csv")
    public ResponseEntity<StreamingResponseBody> revisitedBeneficiaryCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("revisited-beneficiary-report.csv", "text/csv",
                out -> reportService.writeRevisitedBeneficiaryCsv(scoped, out));
    }

    @PostMapping("/revisited-beneficiary/excel")
    public ResponseEntity<StreamingResponseBody> revisitedBeneficiaryExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("revisited-beneficiary-report.xlsx", XLSX,
                out -> reportService.writeRevisitedBeneficiaryExcel(scoped, out));
    }

    @PostMapping("/revisited-cumulative/csv")
    public ResponseEntity<StreamingResponseBody> revisitedCumulativeCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, false);
        return attachment("revisited-cumulative-report.csv", "text/csv",
                out -> reportService.writeRevisitedCumulativeCsv(scoped, out));
    }

    @PostMapping("/revisited-cumulative/excel")
    public ResponseEntity<StreamingResponseBody> revisitedCumulativeExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, false);
        return attachment("revisited-cumulative-report.xlsx", XLSX,
                out -> reportService.writeRevisitedCumulativeExcel(scoped, out));
    }


    /* ===================== Senior citizen 70+ ===================== */

    @PostMapping("/senior-citizen/csv")
    public ResponseEntity<StreamingResponseBody> seniorCitizenCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("senior-citizen-report.csv", "text/csv",
                out -> reportService.writeSeniorCitizenCsv(scoped, out));
    }

    @PostMapping("/senior-citizen/excel")
    public ResponseEntity<StreamingResponseBody> seniorCitizenExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("senior-citizen-report.xlsx", XLSX,
                out -> reportService.writeSeniorCitizenExcel(scoped, out));
    }


    /* ===================== Daily entries ===================== */

    @PostMapping("/daily-entries/csv")
    public ResponseEntity<StreamingResponseBody> dailyEntriesCsv(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("daily-entries-report.csv", "text/csv",
                out -> reportService.writeDailyEntriesCsv(scoped, out));
    }

    @PostMapping("/daily-entries/excel")
    public ResponseEntity<StreamingResponseBody> dailyEntriesExcel(@RequestBody ReportFilterDTO filter) {
        ReportFilterDTO scoped = scope(filter, true);
        return attachment("daily-entries-report.xlsx", XLSX,
                out -> reportService.writeDailyEntriesExcel(scoped, out));
    }


    /* ===================== Helpers ===================== */

    private ReportFilterDTO scope(ReportFilterDTO filter, boolean beneficiaryGroup) {
        return reportService.scopeForCaller(filter, SecurityUtil.getCurrentUserRole(), SecurityUtil.getCurrentUserId(), beneficiaryGroup);
    }

    private ResponseEntity<StreamingResponseBody> attachment(String filename, String contentType,
                                                              StreamingResponseBody body) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + filename)
                .contentType(MediaType.parseMediaType(contentType))
                .body(body);
    }
}
