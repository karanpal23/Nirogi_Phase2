package com.example.nirogi.dashboard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;
import java.util.Map;

/**
 * Server-side shape for {@code GET /dashboard/summary}. Field names and nesting
 * mirror the Angular {@code DashboardSummary} interface exactly so the existing
 * frontend consumes it with no client change. Carries only aggregates
 * (counts / grouped counts) - never beneficiary or screening rows.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardSummaryDTO {

    private long totalScreenings;
    private long pendingLabReports;
    private long completedReports;
    private long referrals;

    /**
     * Total PPP <em>members</em> in the caller's scope (SUPERADMIN/ADMIN: statewide;
     * NODAL_OFFICER/DOCTOR: their own district - beneficiary data has no facility
     * granularity). Every beneficiary row is one member.
     */
    private long totalBeneficiaries;

    /**
     * Total distinct PPP <em>families</em> (distinct {@code pppId}) in the same scope
     * as {@link #totalBeneficiaries}. Always &le; {@code totalBeneficiaries}.
     */
    private long totalFamilies;

    /** Keyed CAT1..CAT6 -> count. Always contains all six keys (zero-filled). */
    private Map<String, Long> categoryCounts;

    /**
     * Category (CAT1..CAT6) split per district, so the frontend can render a single
     * stacked view instead of separate category and district cards. Districts are
     * ordered by total screening count (descending), same ranking as
     * {@link #districtWiseScreenings}. Every row's {@code categoryCounts} map contains
     * all six CAT keys (zero-filled) so the frontend needs no defaulting.
     */
    private List<CategoryByDistrict> categoriesByDistrict;

    /**
     * Pending-lab screening counts per district for the "last 1 week" window - the
     * dashboard's default view for the pending-lab-by-district section. The other
     * windows (month / year / overall) are served on demand by
     * {@code /dashboard/pending-lab-by-district?window=...}.
     */
    private List<DistrictCount> pendingLabByDistrict;

    /**
     * The screening pipeline sliced by the beneficiary's PPP income band, so the
     * frontend can switch bands without a round trip. Always contains all four keys
     * (zero-filled): OVERALL | UPTO_1_8L | ABOVE_1_8_TO_3L | ABOVE_3L.
     *
     * <p>OVERALL is the sum of every band <em>including</em> screenings whose
     * beneficiary has no recorded income, so {@code pipelineByIncome.OVERALL.total}
     * always equals {@link #totalScreenings} while the three named bands may sum to
     * less. Band thresholds match the family-list export.</p>
     */
    private Map<String, PipelineStats> pipelineByIncome;

    private List<DistrictCount> districtWiseScreenings;
    private List<DiseaseStat> diseaseStats;
    private List<DoctorProductivity> doctorProductivity;

    /** Daily screening counts for the last 30 days, ordered by date ascending. */
    private List<DailyTrend> dailyTrend;

    /** ISO-8601 instant the snapshot was computed (or served from cache). */
    private String generatedAt;

    /**
     * One income band's slice of the pipeline. Status counts mirror the top-level
     * KPIs; {@code revisited} and {@code seniors70Plus} are the cohort counts that
     * the status breakdown cannot express (both are subsets of {@code total} that
     * overlap each other and every status).
     */
    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PipelineStats {
        private long total;
        private long completed;
        private long pendingLab;
        private long referred;

        /** Screenings of beneficiaries who have more than one screening program-wide. */
        private long revisited;

        /** Screenings of beneficiaries aged 70 or above. */
        private long seniors70Plus;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DistrictCount {
        private String district;
        private long count;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DiseaseStat {
        private String diagnosis;
        private long count;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DoctorProductivity {
        private String doctorName;
        private long completed;
        private long pendingLab;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DailyTrend {
        /** Date string yyyy-MM-dd. */
        private String date;
        private long count;
    }

    /**
     * One district's category breakdown. {@code categoryCounts} carries all six
     * CAT1..CAT6 keys (zero-filled); {@code total} is the sum, exposed so the
     * frontend can rank districts and draw a stacked bar without re-summing.
     */
    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CategoryByDistrict {
        private String district;
        private Map<String, Long> categoryCounts;
        private long total;
    }
}
