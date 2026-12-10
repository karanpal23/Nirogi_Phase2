package com.example.nirogi.beneficiary.dto;


import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SearchBeneficiaryDTO {

    /*
        OPTIONAL
     */

    private String districtId;

    /*
        SEARCH OPTION 1
     */

    private String pppId;

    /*
        SEARCH OPTION 2
     */

    private String firstName;

    private String mobileNo;

    /*
        PAGINATION (added Phase 2 Step 2). Nullable - the service applies
        safe defaults (page 0, size 20) and a hard cap when absent/invalid.
     */

    private Integer page;

    private Integer size;
}
