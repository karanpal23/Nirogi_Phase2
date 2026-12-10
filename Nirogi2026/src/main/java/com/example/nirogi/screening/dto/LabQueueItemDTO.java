package com.example.nirogi.screening.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * One pending lab order in the lab queue, matching the Angular {@code LabQueueItem}
 * shape consumed by GET /lab/pending.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LabQueueItemDTO {

    private String referenceId;
    private String memberId;
    private String patientName;
    private String category;
    private List<String> tests;
    private String orderedAt;
    private String dueAt;
    private String status;
    private boolean overdue;
}
