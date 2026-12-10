package com.example.nirogi.dashboard.service;

import com.example.nirogi.dashboard.dto.DashboardSummaryDTO;
import com.example.nirogi.dashboard.repository.DashboardProjections;
import com.example.nirogi.dashboard.repository.DashboardRepository;
import com.example.nirogi.screening.enums.ScreeningCategory;
import com.example.nirogi.screening.enums.ScreeningStatus;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Runs the aggregation queries inside a single read-only transaction and assembles
 * the {@link DashboardSummaryDTO}. Kept as a separate bean (not a private method of
 * the service) so the {@code @Transactional} boundary is honored via the Spring proxy.
 */
@Component
@RequiredArgsConstructor
public class DashboardAggregator {

    /** Synthetic band: the sum of every other band, unknown income included. */
    private static final String BAND_OVERALL = "OVERALL";

    /**
     * Bands the API always returns, in display order. UNKNOWN is deliberately absent -
     * those screenings are counted only inside OVERALL, because "no income recorded"
     * is not a band an operator would filter by.
     */
    private static final List<String> INCOME_BANDS =
            Arrays.asList(BAND_OVERALL, "UPTO_1_8L", "ABOVE_1_8_TO_3L", "ABOVE_3L");

    private final DashboardRepository repository;

    /**
     * @param districtId        scopes results to a single district (NODAL_OFFICER); {@code null} for unscoped.
     * @param doctorId          scopes results to a single doctor (DOCTOR); {@code null} for unscoped.
     * @param totalBeneficiaries pre-resolved by the caller (statewide count for SUPERADMIN/ADMIN,
     *                           district count for NODAL_OFFICER/DOCTOR) - passed through as-is.
     * @param totalFamilies      pre-resolved by the caller (distinct pppId over the same scope
     *                           as {@code totalBeneficiaries}) - passed through as-is.
     */
    @Transactional(readOnly = true)
    public DashboardSummaryDTO aggregate(int topN, Long districtId, Long doctorId,
                                         long totalBeneficiaries, long totalFamilies) {

        long total = 0;
        long pendingLab = 0;
        long completed = 0;
        long referrals = 0;

        for (DashboardProjections.StatusCountView row : repository.countByStatus(districtId, doctorId)) {
            long c = row.getCount();
            total += c;
            ScreeningStatus status = row.getStatus();
            if (status == ScreeningStatus.PENDING_LAB) {
                pendingLab = c;
            } else if (status == ScreeningStatus.COMPLETED) {
                completed = c;
            } else if (status == ScreeningStatus.REFERRED) {
                referrals = c;
            }
        }

        // Category counts: zero-fill all six so the frontend Record<Category,number> is complete.
        Map<String, Long> categoryCounts = new LinkedHashMap<>();
        for (ScreeningCategory cat : ScreeningCategory.values()) {
            categoryCounts.put(cat.name(), 0L);
        }
        for (DashboardProjections.CategoryCountView row : repository.countByCategory(districtId, doctorId)) {
            if (row.getCategory() != null) {
                categoryCounts.put(row.getCategory().name(), row.getCount());
            }
        }

        List<DashboardSummaryDTO.DistrictCount> districts = new ArrayList<>();
        for (DashboardProjections.DistrictCountView row : repository.topDistricts(districtId, doctorId, topN)) {
            districts.add(DashboardSummaryDTO.DistrictCount.builder()
                    .district(row.getDistrict())
                    .count(row.getCount())
                    .build());
        }

        List<DashboardSummaryDTO.CategoryByDistrict> categoriesByDistrict =
                buildCategoriesByDistrict(districtId, doctorId, topN);

        List<DashboardSummaryDTO.DistrictCount> pendingLabByDistrict = new ArrayList<>();
        LocalDateTime oneWeekAgo = LocalDateTime.now().minusWeeks(1);
        for (DashboardProjections.DistrictCountView row :
                repository.pendingLabByDistrict(oneWeekAgo, districtId, doctorId, topN)) {
            pendingLabByDistrict.add(DashboardSummaryDTO.DistrictCount.builder()
                    .district(row.getDistrict())
                    .count(row.getCount())
                    .build());
        }

        List<DashboardSummaryDTO.DiseaseStat> diseases = new ArrayList<>();
        for (DashboardProjections.DiagnosisCountView row : repository.topDiagnoses(districtId, doctorId, topN)) {
            diseases.add(DashboardSummaryDTO.DiseaseStat.builder()
                    .diagnosis(row.getDiagnosis())
                    .count(row.getCount())
                    .build());
        }

        List<DashboardSummaryDTO.DoctorProductivity> doctors = new ArrayList<>();
        for (DashboardProjections.DoctorProductivityView row : repository.doctorProductivity(districtId, doctorId, topN)) {
            doctors.add(DashboardSummaryDTO.DoctorProductivity.builder()
                    .doctorName(row.getDoctorName())
                    .completed(row.getCompleted())
                    .pendingLab(row.getPendingLab())
                    .build());
        }

        List<DashboardSummaryDTO.DailyTrend> dailyTrend = buildDailyTrend(districtId, doctorId);

        return DashboardSummaryDTO.builder()
                .pipelineByIncome(incomePipeline(districtId, doctorId))
                .totalScreenings(total)
                .pendingLabReports(pendingLab)
                .completedReports(completed)
                .referrals(referrals)
                .totalBeneficiaries(totalBeneficiaries)
                .totalFamilies(totalFamilies)
                .categoryCounts(categoryCounts)
                .categoriesByDistrict(categoriesByDistrict)
                .districtWiseScreenings(districts)
                .pendingLabByDistrict(pendingLabByDistrict)
                .diseaseStats(diseases)
                .doctorProductivity(doctors)
                .dailyTrend(dailyTrend)
                .generatedAt(Instant.now().toString())
                .build();
    }

    /**
     * Folds the (district, category) rows into one per-district record with a
     * zero-filled CAT1..CAT6 map and total, then ranks by total and caps at
     * {@code topN}. Done in Java (not SQL) because a district's total is the sum of
     * its rows - cheaper than a second query.
     */
    private List<DashboardSummaryDTO.CategoryByDistrict> buildCategoriesByDistrict(
            Long districtId, Long doctorId, int topN) {
        Map<String, DashboardSummaryDTO.CategoryByDistrict> byDistrict = new LinkedHashMap<>();
        for (DashboardProjections.DistrictCategoryCountView row :
                repository.categoriesByDistrict(districtId, doctorId)) {
            if (row.getDistrict() == null || row.getCategory() == null) {
                continue;
            }
            DashboardSummaryDTO.CategoryByDistrict entry = byDistrict.computeIfAbsent(
                    row.getDistrict(), name -> newCategoryByDistrict(name));
            entry.getCategoryCounts().put(row.getCategory().name(), row.getCount());
            entry.setTotal(entry.getTotal() + row.getCount());
        }
        List<DashboardSummaryDTO.CategoryByDistrict> ranked = new ArrayList<>(byDistrict.values());
        ranked.sort((a, b) -> Long.compare(b.getTotal(), a.getTotal()));
        if (ranked.size() > topN) {
            return ranked.subList(0, topN);
        }
        return ranked;
    }

    private DashboardSummaryDTO.CategoryByDistrict newCategoryByDistrict(String name) {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (ScreeningCategory cat : ScreeningCategory.values()) {
            counts.put(cat.name(), 0L);
        }
        return DashboardSummaryDTO.CategoryByDistrict.builder()
                .district(name)
                .categoryCounts(counts)
                .total(0L)
                .build();
    }

    /**
     * Builds the last-30-day daily screening trend, zero-filling days with no screenings
     * so the frontend always gets exactly 30 data points.
     */
    private List<DashboardSummaryDTO.DailyTrend> buildDailyTrend(Long districtId, Long doctorId) {
        LocalDate today = LocalDate.now();
        LocalDateTime since = today.minusDays(29).atStartOfDay();

        Map<String, Long> byDay = new LinkedHashMap<>();
        for (DashboardProjections.DailyTrendView row : repository.dailyTrend(since, districtId, doctorId)) {
            byDay.put(row.getDay(), row.getCount());
        }

        List<DashboardSummaryDTO.DailyTrend> trend = new ArrayList<>(30);
        for (int i = 29; i >= 0; i--) {
            String day = today.minusDays(i).toString();
            long count = byDay.getOrDefault(day, 0L);
            trend.add(DashboardSummaryDTO.DailyTrend.builder().date(day).count(count).build());
        }
        return trend;
    }

    /**
     * Turns the (at most 4) rows of the income-band query into the zero-filled map the
     * frontend switches between. Every row is also accumulated into OVERALL - including
     * the UNKNOWN row - so OVERALL.total reconciles with totalScreenings even when some
     * beneficiaries have no recorded income.
     */
    private Map<String, DashboardSummaryDTO.PipelineStats> incomePipeline(Long districtId, Long doctorId) {
        Map<String, DashboardSummaryDTO.PipelineStats> byBand = new LinkedHashMap<>();
        for (String band : INCOME_BANDS) {
            byBand.put(band, new DashboardSummaryDTO.PipelineStats());
        }

        DashboardSummaryDTO.PipelineStats overall = byBand.get(BAND_OVERALL);
        for (DashboardProjections.IncomePipelineView row : repository.pipelineByIncomeBand(districtId, doctorId)) {
            add(overall, row);
            DashboardSummaryDTO.PipelineStats band = byBand.get(row.getBand());
            if (band != null) {
                add(band, row);
            }
        }
        return byBand;
    }

    private void add(DashboardSummaryDTO.PipelineStats target, DashboardProjections.IncomePipelineView row) {
        target.setTotal(target.getTotal() + row.getTotal());
        target.setCompleted(target.getCompleted() + row.getCompleted());
        target.setPendingLab(target.getPendingLab() + row.getPendingLab());
        target.setReferred(target.getReferred() + row.getReferred());
        target.setRevisited(target.getRevisited() + row.getRevisited());
        target.setSeniors70Plus(target.getSeniors70Plus() + row.getSeniors70Plus());
    }
}
