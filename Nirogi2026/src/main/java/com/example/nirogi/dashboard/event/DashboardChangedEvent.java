package com.example.nirogi.dashboard.event;

/**
 * Published (after commit) by any write path that affects dashboard aggregates -
 * e.g. a new screening, a submitted lab result, a referral. The dashboard service
 * listens for this and invalidates its in-process cache so the next read recomputes
 * from live data, giving near-real-time freshness without external infrastructure.
 *
 * <p>Plain POJO event (Spring 4.2+ supports non-ApplicationEvent payloads).</p>
 */
public class DashboardChangedEvent {

    private final String reason;

    public DashboardChangedEvent(String reason) {
        this.reason = reason;
    }

    public String getReason() {
        return reason;
    }
}
