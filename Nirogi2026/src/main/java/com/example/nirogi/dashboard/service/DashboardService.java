package com.example.nirogi.dashboard.service;

import com.example.nirogi.dashboard.dto.DashboardSummaryDTO;

import java.util.List;

public interface DashboardService {

    /** Time windows supported by {@link #pendingLabByDistrict}. */
    enum PendingLabWindow { WEEK, MONTH, YEAR, OVERALL }

    /**
     * Returns the dashboard summary scoped to the caller's role: unscoped for
     * SUPERADMIN/ADMIN, district-scoped for NODAL_OFFICER, doctor-scoped for DOCTOR.
     * Served from a short-lived in-process cache (keyed by scope); recomputed on a
     * cache miss, on TTL expiry, or immediately after a {@code DashboardChangedEvent}
     * invalidation.
     *
     * @param role   the caller's role, e.g. {@code "NODAL_OFFICER"}
     * @param userId the caller's user id
     */
    DashboardSummaryDTO getSummary(String role, Long userId);

    /**
     * Pending-lab screening counts by district within the given time window, scoped
     * to the caller like {@link #getSummary}. Not cached: the window param would
     * multiply cache keys and this query is a single indexed group-by anyway.
     */
    List<DashboardSummaryDTO.DistrictCount> pendingLabByDistrict(
            String role, Long userId, PendingLabWindow window);
}
