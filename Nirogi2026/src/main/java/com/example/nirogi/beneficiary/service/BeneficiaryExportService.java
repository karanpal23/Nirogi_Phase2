package com.example.nirogi.beneficiary.service;

import com.example.nirogi.beneficiary.dto.FamilyExportFilterDTO;

import java.io.OutputStream;

public interface BeneficiaryExportService {

    /**
     * Validates the filter and resolves the caller's effective district (forced to the
     * caller's own district for NODAL_OFFICER). Throws {@link IllegalArgumentException}
     * (mapped to HTTP 400) on an unknown district or income band.
     */
    FamilyExportContext resolveContext(FamilyExportFilterDTO filter, String callerRole, Long callerId);

    /** Streams the family-list CSV for an already-resolved context. */
    void writeFamilyListCsv(FamilyExportContext context, OutputStream out);
}
