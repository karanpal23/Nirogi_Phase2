package com.example.nirogi.dashboard.serviceImpl;

import com.example.nirogi.beneficiary.repository.BeneficiaryRepository;
import com.example.nirogi.dashboard.dto.DashboardSummaryDTO;
import com.example.nirogi.dashboard.event.DashboardChangedEvent;
import com.example.nirogi.dashboard.repository.DashboardProjections;
import com.example.nirogi.dashboard.repository.DashboardRepository;
import com.example.nirogi.dashboard.service.DashboardAggregator;
import com.example.nirogi.dashboard.service.DashboardService;
import com.example.nirogi.masterdata.entity.District;
import com.example.nirogi.masterdata.repository.DistrictRepository;
import com.example.nirogi.user.entity.User;
import com.example.nirogi.user.repository.UserRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Caching facade over {@link DashboardAggregator}.
 *
 * <p>Why this design (no Redis available):</p>
 * <ul>
 *   <li><b>Always correct:</b> values are recomputed from live tables, so they never
 *       drift the way hand-maintained counters do.</li>
 *   <li><b>Fast under load:</b> a short TTL cache absorbs refresh storms - many admins
 *       hitting the dashboard share one computation.</li>
 *   <li><b>Near-real-time:</b> a {@link DashboardChangedEvent} invalidates the cache the
 *       moment a screening/lab write commits, so the next read reflects it.</li>
 * </ul>
 *
 * <p>The summary is role-scoped (unscoped for SUPERADMIN/ADMIN, per-district for
 * NODAL_OFFICER, per-doctor for DOCTOR), so the cache is keyed by scope: each scope
 * gets its own immutable snapshot, swapped atomically - safe for concurrent reads.</p>
 */
@Service
public class DashboardServiceImpl implements DashboardService {

    private static final Logger log = LoggerFactory.getLogger(DashboardServiceImpl.class);

    private static final String ROLE_NODAL_OFFICER = "NODAL_OFFICER";
    private static final String ROLE_DOCTOR = "DOCTOR";

    private final DashboardAggregator aggregator;
    private final UserRepository userRepository;
    private final DistrictRepository districtRepository;
    private final BeneficiaryRepository beneficiaryRepository;
    private final DashboardRepository dashboardRepository;
    private final long ttlMillis;
    private final int topN;

    private final ConcurrentHashMap<String, Snapshot> cache = new ConcurrentHashMap<>();
    private final Object recomputeLock = new Object();

    public DashboardServiceImpl(
            DashboardAggregator aggregator,
            UserRepository userRepository,
            DistrictRepository districtRepository,
            BeneficiaryRepository beneficiaryRepository,
            DashboardRepository dashboardRepository,
            @Value("${dashboard.summary.cache-ttl-seconds:30}") long ttlSeconds,
            @Value("${dashboard.summary.top-n:20}") int topN) {
        this.aggregator = aggregator;
        this.userRepository = userRepository;
        this.districtRepository = districtRepository;
        this.beneficiaryRepository = beneficiaryRepository;
        this.dashboardRepository = dashboardRepository;
        this.ttlMillis = Math.max(0, ttlSeconds) * 1000L;
        this.topN = topN <= 0 ? 20 : topN;
    }

    @Override
    public DashboardSummaryDTO getSummary(String role, Long userId) {
        Scope scope = resolveScope(role, userId);
        String key = scope.cacheKey();
        long now = System.currentTimeMillis();

        Snapshot current = cache.get(key);
        if (current != null && now < current.expiresAt) {
            return current.data;
        }

        // Cache miss / expired: recompute once, let other threads reuse the result.
        synchronized (recomputeLock) {
            Snapshot afterLock = cache.get(key);
            if (afterLock != null && System.currentTimeMillis() < afterLock.expiresAt) {
                return afterLock.data;
            }
            DashboardSummaryDTO fresh = aggregator.aggregate(
                    topN, scope.districtId, scope.doctorId,
                    scope.totalBeneficiaries, scope.totalFamilies);
            cache.put(key, new Snapshot(fresh, System.currentTimeMillis() + ttlMillis));
            return fresh;
        }
    }

    @Override
    public List<DashboardSummaryDTO.DistrictCount> pendingLabByDistrict(
            String role, Long userId, PendingLabWindow window) {
        Scope scope = resolveScope(role, userId);
        LocalDateTime since = windowStart(window);
        List<DashboardSummaryDTO.DistrictCount> out = new ArrayList<>();
        for (DashboardProjections.DistrictCountView row :
                dashboardRepository.pendingLabByDistrict(since, scope.districtId, scope.doctorId, topN)) {
            out.add(DashboardSummaryDTO.DistrictCount.builder()
                    .district(row.getDistrict())
                    .count(row.getCount())
                    .build());
        }
        return out;
    }

    /** Null for OVERALL (no lower bound); otherwise now minus the window. */
    private LocalDateTime windowStart(PendingLabWindow window) {
        LocalDateTime now = LocalDateTime.now();
        if (window == null) {
            return now.minusWeeks(1);
        }
        switch (window) {
            case WEEK:  return now.minusWeeks(1);
            case MONTH: return now.minusMonths(1);
            case YEAR:  return now.minusYears(1);
            case OVERALL:
            default:    return null;
        }
    }

    /**
     * Resolves the caller's role into an aggregation scope. NODAL_OFFICER is scoped
     * by the district on their user record; DOCTOR is scoped to their own screenings
     * (but, for the beneficiary count, to their own district - beneficiary/PPP data has
     * no facility granularity); everyone else (SUPERADMIN/ADMIN) sees the unscoped,
     * org-wide view.
     */
    private Scope resolveScope(String role, Long userId) {
        if (ROLE_NODAL_OFFICER.equals(role)) {
            Long districtId = userRepository.findById(userId).map(User::getDistrictId).orElse(null);
            String districtName = districtName(districtId);
            return new Scope(districtId, null,
                    beneficiariesInDistrict(districtName),
                    familiesInDistrict(districtName));
        }
        if (ROLE_DOCTOR.equals(role)) {
            Long districtId = userRepository.findById(userId).map(User::getDistrictId).orElse(null);
            String districtName = districtName(districtId);
            return new Scope(null, userId,
                    beneficiariesInDistrict(districtName),
                    familiesInDistrict(districtName));
        }
        return new Scope(null, null,
                beneficiaryRepository.count(),
                beneficiaryRepository.countDistinctFamilies());
    }

    private String districtName(Long districtId) {
        if (districtId == null) {
            return null;
        }
        return districtRepository.findById(districtId).map(District::getName).orElse(null);
    }

    private long beneficiariesInDistrict(String districtName) {
        return districtName == null ? 0L : beneficiaryRepository.countByDistrict(districtName);
    }

    private long familiesInDistrict(String districtName) {
        return districtName == null ? 0L : beneficiaryRepository.countDistinctFamiliesByDistrict(districtName);
    }

    /**
     * Invalidate on any dashboard-affecting write. Runs after the publishing
     * transaction commits (events published post-commit), so the recompute sees
     * the new data. Cheap: just drops every cached scope's snapshot.
     */
    @EventListener
    public void onDashboardChanged(DashboardChangedEvent event) {
        cache.clear();
        if (log.isDebugEnabled()) {
            log.debug("Dashboard cache invalidated: {}", event.getReason());
        }
    }

    private static final class Scope {
        private final Long districtId;
        private final Long doctorId;
        private final long totalBeneficiaries;
        private final long totalFamilies;

        private Scope(Long districtId, Long doctorId, long totalBeneficiaries, long totalFamilies) {
            this.districtId = districtId;
            this.doctorId = doctorId;
            this.totalBeneficiaries = totalBeneficiaries;
            this.totalFamilies = totalFamilies;
        }

        private String cacheKey() {
            if (districtId == null && doctorId == null) {
                return "ALL";
            }
            return "D:" + districtId + ":DOC:" + doctorId;
        }
    }

    private static final class Snapshot {
        private final DashboardSummaryDTO data;
        private final long expiresAt;

        private Snapshot(DashboardSummaryDTO data, long expiresAt) {
            this.data = data;
            this.expiresAt = expiresAt;
        }
    }
}
