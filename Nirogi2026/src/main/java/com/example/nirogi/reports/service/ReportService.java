package com.example.nirogi.reports.service;


import com.example.nirogi.reports.dto.ReportFilterDTO;

import java.io.OutputStream;

public interface ReportService {

    /**
     * Applies caller-based authorization/scoping to a filter before it's used. DOCTOR is
     * forced onto their own facility (any client-supplied facilityId/districtId is
     * discarded) and denied entirely for non-beneficiary-group reports; everyone else's
     * filter passes through unchanged. Call this before {@code writeXxx} so an
     * unauthorized request fails with a clean 403 before the streaming response commits
     * its headers, instead of mid-stream.
     *
     * @param beneficiaryGroup true for beneficiary, income-beneficiary, revisited-beneficiary,
     *                          senior-citizen, daily-entries; false for cumulative/user reports.
     */
    ReportFilterDTO scopeForCaller(ReportFilterDTO filter, String callerRole, Long callerId, boolean beneficiaryGroup);

    /* ---------- Core streaming writers (constant memory) ---------- */

    void writeBeneficiaryCsv(ReportFilterDTO filter, OutputStream out);
    void writeBeneficiaryExcel(ReportFilterDTO filter, OutputStream out);

    void writeCumulativeCsv(ReportFilterDTO filter, OutputStream out);
    void writeCumulativeExcel(ReportFilterDTO filter, OutputStream out);

    /* ---------- User (doctor productivity) report ---------- */

    void writeUserReportCsv(ReportFilterDTO filter, OutputStream out);
    void writeUserReportExcel(ReportFilterDTO filter, OutputStream out);

    /* ---------- Income-based beneficiary (PPP scheme) ---------- */

    void writeIncomeBeneficiaryCsv(ReportFilterDTO filter, OutputStream out);
    void writeIncomeBeneficiaryExcel(ReportFilterDTO filter, OutputStream out);

    void writeIncomeCumulativeCsv(ReportFilterDTO filter, OutputStream out);
    void writeIncomeCumulativeExcel(ReportFilterDTO filter, OutputStream out);

    /* ---------- Revisited beneficiary (repeat screenings) ---------- */

    void writeRevisitedBeneficiaryCsv(ReportFilterDTO filter, OutputStream out);
    void writeRevisitedBeneficiaryExcel(ReportFilterDTO filter, OutputStream out);

    void writeRevisitedCumulativeCsv(ReportFilterDTO filter, OutputStream out);
    void writeRevisitedCumulativeExcel(ReportFilterDTO filter, OutputStream out);

    /* ---------- Senior citizen 70+ ---------- */

    void writeSeniorCitizenCsv(ReportFilterDTO filter, OutputStream out);
    void writeSeniorCitizenExcel(ReportFilterDTO filter, OutputStream out);

    /* ---------- Daily entries (today's screenings) ---------- */

    void writeDailyEntriesCsv(ReportFilterDTO filter, OutputStream out);
    void writeDailyEntriesExcel(ReportFilterDTO filter, OutputStream out);


    /* ---------- Legacy byte[] variants (deprecated) ---------- */

    @Deprecated byte[] generateBeneficiaryCsv(ReportFilterDTO filter);
    @Deprecated byte[] generateBeneficiaryExcel(ReportFilterDTO filter);
    @Deprecated byte[] generateCumulativeCsv(ReportFilterDTO filter);
    @Deprecated byte[] generateCumulativeExcel(ReportFilterDTO filter);
}
