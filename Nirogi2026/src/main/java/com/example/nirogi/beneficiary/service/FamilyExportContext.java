package com.example.nirogi.beneficiary.service;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * Fully resolved & validated export parameters, produced by
 * {@link BeneficiaryExportService#resolveContext}. Resolving eagerly (district lookup,
 * income-band validation) before the streaming response starts means a bad request
 * still gets a clean 400 - once {@code StreamingResponseBody} begins writing, the HTTP
 * status/headers are already committed and can no longer change.
 */
@Getter
@AllArgsConstructor
public class FamilyExportContext {

    private final String districtName;
    private final String incomeBand;
}
