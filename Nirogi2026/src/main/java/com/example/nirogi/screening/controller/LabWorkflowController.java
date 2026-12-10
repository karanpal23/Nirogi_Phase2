package com.example.nirogi.screening.controller;

import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.dashboard.event.DashboardChangedEvent;
import com.example.nirogi.screening.dto.*;
import com.example.nirogi.screening.service.LabWorkflowService;

import lombok.RequiredArgsConstructor;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.repository.query.Param;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/lab")
@RequiredArgsConstructor
public class LabWorkflowController {

    private final LabWorkflowService service;
    private final ApplicationEventPublisher eventPublisher;



    @PostMapping("/order")
    public LabOrderResponseDTO createOrder(
            @RequestBody
            CreateLabOrderDTO request
    ) {

        Long userId =SecurityUtil.getCurrentUserId();;

        return service.createLabOrder(
                request,
                userId
        );
    }

    @GetMapping("/tests/{referenceId}")
    public LabOrderViewDTO getTests(
            @PathVariable
            String referenceId
    ) {

        return service.getLabTests(
                referenceId
        );
    }

    @GetMapping("/pending")
    public java.util.List<LabQueueItemDTO> pendingQueue() {
        return service.getPendingQueue();
    }

    @PostMapping("/results")
    public LabOrderResponseDTO submitResult(
            @RequestBody
            SubmitLabResultsDTO request
    ) {

        Long userId =SecurityUtil.getCurrentUserId();

        LabOrderResponseDTO response = service.submitLabResults(
                request,
                userId
        );

        // Lab results can move screenings to COMPLETED -> refresh dashboard.
        eventPublisher.publishEvent(new DashboardChangedEvent("lab.results"));

        return response;
    }
}
