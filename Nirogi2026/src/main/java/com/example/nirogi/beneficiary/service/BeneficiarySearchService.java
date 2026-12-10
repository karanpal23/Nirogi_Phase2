package com.example.nirogi.beneficiary.service;


import com.example.nirogi.beneficiary.dto.*;
import com.example.nirogi.common.dto.PageResponseDTO;

import java.util.List;

public interface BeneficiarySearchService {

    /**
     * @deprecated Unpaged variant kept for backward compatibility. Prefer
     * {@link #searchBeneficiaryPaged(SearchBeneficiaryDTO)} which returns a
     * bounded, DTO-projected page.
     */
    @Deprecated
    List<BeneficiarySearchResponseDTO> searchBeneficiary(SearchBeneficiaryDTO request);

    /** Paged, DTO-projected search (by PPP id, or name-prefix + mobile). */
    PageResponseDTO<BeneficiarySearchResponseDTO> searchBeneficiaryPaged(SearchBeneficiaryDTO request);

    /** All members sharing a PPP id. */
    List<BeneficiarySearchResponseDTO> getFamily(String pppId);

    /** Keyset browse of the full table ordered by id (cursor = last seen id). */
    PageResponseDTO<BeneficiarySearchResponseDTO> browse(Long cursor, int limit);
}
