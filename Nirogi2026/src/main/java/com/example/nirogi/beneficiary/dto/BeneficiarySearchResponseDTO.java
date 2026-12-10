package com.example.nirogi.beneficiary.dto;


import java.time.LocalDate;
import java.time.LocalDateTime;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BeneficiarySearchResponseDTO {

    private Long beneficiaryId;

    private String memberId;

    private String pppId;

    private String firstName;

    private String lastName;

    private String fatherHusbandFirstname;

    private LocalDate dateOfBirth;

    private String gender;

    private String mobileNo;

    private String district;

    private Double income;

    /**
     * Date/time of the most recent screening for this beneficiary,
     * or {@code null} if never screened. Populated by a correlated
     * subquery in the repository so the frontend can show "View" vs "Next".
     */
    private LocalDateTime lastScreeningDate;
}