package com.example.nirogi.screening.dto;

import lombok.*;

import java.time.LocalDateTime;

/**
 * Summary row returned by GET /screening/history/{memberId} for the
 * beneficiary screening history modal.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ScreeningHistoryItemDTO {

    private String referenceId;
    private String category;
    private String status;
    private LocalDateTime screeningDate;
}
