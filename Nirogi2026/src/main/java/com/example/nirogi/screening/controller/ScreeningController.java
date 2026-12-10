package com.example.nirogi.screening.controller;


import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.dashboard.event.DashboardChangedEvent;
import com.example.nirogi.screening.dto.*;
import com.example.nirogi.screening.service.ScreeningService;

import lombok.RequiredArgsConstructor;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/screening")
@RequiredArgsConstructor
public class ScreeningController {

    private final ScreeningService service;
    private final ApplicationEventPublisher eventPublisher;


    @PostMapping("/create")
    public ScreeningResponseDTO createScreening(
            @RequestBody CreateScreeningDTO request
    ) {

        Long doctorId =
                SecurityUtil.getCurrentUserId();

        ScreeningResponseDTO response = service.createScreening(
                request,
                doctorId
        );

        // Counts changed -> drop the dashboard cache so the next read is fresh.
        eventPublisher.publishEvent(new DashboardChangedEvent("screening.created"));

        return response;
    }


    @PostMapping("/create-with-data")
    public ScreeningResponseDTO createScreeningWithData(
            @RequestBody CreateScreeningWithDataDTO request
    ) {

        Long doctorId =
                SecurityUtil.getCurrentUserId();

        ScreeningResponseDTO response = service.createScreeningWithData(
                request,
                doctorId
        );

        eventPublisher.publishEvent(new DashboardChangedEvent("screening.created"));

        return response;
    }


    @PostMapping("/lab-result")
    public ScreeningResponseDTO submitLabResult(
            @RequestBody LabResultDTO request
    ) {

        Long userId =
                SecurityUtil.getCurrentUserId();

        ScreeningResponseDTO response = service.submitLabResult(
                request,
                userId
        );

        eventPublisher.publishEvent(new DashboardChangedEvent("screening.labResult"));

        return response;
    }


    /**
     * Returns the full screening history for a beneficiary (newest first).
     * Used by the beneficiary search history modal.
     */
    @GetMapping("/history/{memberId}")
    public List<ScreeningHistoryItemDTO> getHistory(
            @PathVariable String memberId
    ) {
        return service.getHistoryByMemberId(memberId);
    }
}
