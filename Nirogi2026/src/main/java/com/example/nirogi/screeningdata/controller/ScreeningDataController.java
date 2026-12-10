package com.example.nirogi.screeningdata.controller;

import com.example.nirogi.dashboard.event.DashboardChangedEvent;
import com.example.nirogi.screeningdata.dto.*;
import com.example.nirogi.screeningdata.service.ScreeningDataService;

import lombok.RequiredArgsConstructor;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/screening-data")
@RequiredArgsConstructor
public class ScreeningDataController {

    private final ScreeningDataService service;
    private final ApplicationEventPublisher eventPublisher;


    @PostMapping("/save")
    public ScreeningDataResponseDTO saveScreeningData(
            @RequestBody SaveScreeningDataDTO request
    ) {

        ScreeningDataResponseDTO response = service.saveScreeningData(
                request
        );

        // Diagnosis/clinical indicators changed -> refresh dashboard diseaseStats.
        eventPublisher.publishEvent(new DashboardChangedEvent("screeningData.saved"));

        return response;
    }


    @GetMapping("/{referenceId}")
    public ScreeningDataViewDTO getScreeningData(
            @PathVariable String referenceId
    ) {

        return service.getScreeningData(
                referenceId
        );
    }
}