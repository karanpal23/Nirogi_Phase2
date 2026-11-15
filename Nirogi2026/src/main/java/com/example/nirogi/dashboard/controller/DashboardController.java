package com.example.nirogi.dashboard.controller;

import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.dashboard.dto.DashboardSummaryDTO;
import com.example.nirogi.dashboard.service.DashboardService;
import com.example.nirogi.dashboard.service.DashboardService.PendingLabWindow;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Dashboard read API. Returns ONLY aggregates (counts / grouped counts) - never
 * beneficiary or screening rows - matching the Angular {@code DashboardService}
 * contract at {@code GET /dashboard/summary}. Results are scoped to the caller's
 * role: SUPERADMIN/ADMIN see everything, NODAL_OFFICER sees their district,
 * DOCTOR sees their own screenings.
 */
@RestController
@RequestMapping("/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('SUPERADMIN','ADMIN','DOCTOR','NODAL_OFFICER')")
    public DashboardSummaryDTO getSummary() {
        return dashboardService.getSummary(SecurityUtil.getCurrentUserRole(), SecurityUtil.getCurrentUserId());
    }

    /**
     * Pending-lab screening counts per district for the given time window
     * ({@code WEEK} | {@code MONTH} | {@code YEAR} | {@code OVERALL}). Not cached -
     * the frontend swaps windows with each chip click and the query is one indexed
     * group-by.
     */
    @GetMapping("/pending-lab-by-district")
    @PreAuthorize("hasAnyRole('SUPERADMIN','ADMIN','DOCTOR','NODAL_OFFICER')")
    public List<DashboardSummaryDTO.DistrictCount> pendingLabByDistrict(
            @RequestParam(name = "window", defaultValue = "WEEK") PendingLabWindow window) {
        return dashboardService.pendingLabByDistrict(
                SecurityUtil.getCurrentUserRole(), SecurityUtil.getCurrentUserId(), window);
    }
}
