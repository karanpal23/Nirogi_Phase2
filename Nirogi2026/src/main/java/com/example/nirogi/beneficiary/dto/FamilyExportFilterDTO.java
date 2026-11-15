package com.example.nirogi.beneficiary.dto;

import lombok.*;

/**
 * Filter for the Nodal Officer "download family list" feature
 * ({@code POST /beneficiary/export/family-list/csv}).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FamilyExportFilterDTO {

    /**
     * Only honored for SUPERADMIN/ADMIN. NODAL_OFFICER is always scoped to the
     * district on their own user record - any value sent here is ignored for them.
     */
    private Long districtId;

    /** UPTO_1_8L | ABOVE_1_8_TO_3L | OVERALL. Defaults to OVERALL when blank. */
    private String incomeBand;
}
