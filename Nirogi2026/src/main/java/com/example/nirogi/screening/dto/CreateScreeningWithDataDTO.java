package com.example.nirogi.screening.dto;

import lombok.Data;
import java.util.List;

@Data
public class CreateScreeningWithDataDTO {

    private String memberId;

    private String category;

    private Long districtId;

    private Long facilityId;

    private Boolean labRequired;

    private List<String> labTests;

    private String historySection;

    private String generalExamSection;

    private String systemicSection;

    private String mandatorySection;

    private String diagnosisSection;

    private String prescriptionSection;
}
