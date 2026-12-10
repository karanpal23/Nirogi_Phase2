package com.example.nirogi.reports.dto;


import lombok.*;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReportFilterDTO {

    private Long districtId;

    private Long facilityId;

    private String category;

    /** Optional ScreeningStatus filter, e.g. COMPLETED / PENDING_LAB / REFERRED. */
    private String status;

    /** Optional diagnosis code filter (matches screening_clinical_indicator.diagnosis_code). */
    private String diagnosis;

    private LocalDate fromDate;

    private LocalDate toDate;
}