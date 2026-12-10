package com.example.nirogi.screening.service;


import com.example.nirogi.screening.dto.*;

import java.util.List;

public interface ScreeningService {

    ScreeningResponseDTO createScreening(
            CreateScreeningDTO request,
            Long doctorId
    );

    ScreeningResponseDTO createScreeningWithData(
            CreateScreeningWithDataDTO request,
            Long doctorId
    );

    ScreeningResponseDTO submitLabResult(
            LabResultDTO request,
            Long userId
    );

    /**
     * Returns all screening records for a beneficiary (identified by member ID),
     * ordered newest first, for display in the history modal.
     */
    List<ScreeningHistoryItemDTO> getHistoryByMemberId(String memberId);
}