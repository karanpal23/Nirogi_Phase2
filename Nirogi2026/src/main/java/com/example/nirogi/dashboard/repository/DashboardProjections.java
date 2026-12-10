package com.example.nirogi.dashboard.repository;

import com.example.nirogi.screening.enums.ScreeningCategory;
import com.example.nirogi.screening.enums.ScreeningStatus;

/**
 * Spring Data closed projection interfaces used by {@link DashboardRepository}.
 * Closed projections let Hibernate select only the grouped columns (never SELECT *),
 * which is exactly what the dashboard rules require.
 */
public final class DashboardProjections {

    private DashboardProjections() {
    }

    /** One row per screening status with its count. */
    public interface StatusCountView {
        ScreeningStatus getStatus();
        long getCount();
    }

    /** One row per screening category with its count. */
    public interface CategoryCountView {
        ScreeningCategory getCategory();
        long getCount();
    }

    /** District display name + screening count (native join to district). */
    public interface DistrictCountView {
        String getDistrict();
        long getCount();
    }

    /** Diagnosis code + occurrence count (native, from clinical indicators). */
    public interface DiagnosisCountView {
        String getDiagnosis();
        long getCount();
    }

    /** Per-doctor completed vs pending-lab screening counts. */
    public interface DoctorProductivityView {
        String getDoctorName();
        long getCompleted();
        long getPendingLab();
    }

    /** One row per (district, category) with the count of screenings. */
    public interface DistrictCategoryCountView {
        String getDistrict();
        ScreeningCategory getCategory();
        long getCount();
    }

    /** One row per day with the screening count for that day. */
    public interface DailyTrendView {
        String getDay();
        long getCount();
    }

    /**
     * One row per PPP income band with the full screening pipeline for that band.
     * {@code band} is UPTO_1_8L | ABOVE_1_8_TO_3L | ABOVE_3L | UNKNOWN (no income on
     * the beneficiary record) - the aggregator folds every band, UNKNOWN included,
     * into the synthetic OVERALL bucket.
     */
    public interface IncomePipelineView {
        String getBand();
        long getTotal();
        long getCompleted();
        long getPendingLab();
        long getReferred();
        long getRevisited();
        long getSeniors70Plus();
    }
}
