package com.example.nirogi.beneficiary.controller;


import com.example.nirogi.beneficiary.dto.*;
import com.example.nirogi.beneficiary.service.BeneficiarySearchService;
import com.example.nirogi.common.dto.PageResponseDTO;

import lombok.RequiredArgsConstructor;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/beneficiary")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('SUPERADMIN','ADMIN','DOCTOR','NODAL_OFFICER')")
public class BeneficiarySearchController {

    private final BeneficiarySearchService service;


    /**
     * Paged beneficiary search. Returns a {@link PageResponseDTO}; the Angular
     * client already normalizes both the paged object and a bare array, so this
     * is backward-compatible.
     */
    @PostMapping("/search")
    public PageResponseDTO<BeneficiarySearchResponseDTO> search(
            @RequestBody SearchBeneficiaryDTO request) {
        return service.searchBeneficiaryPaged(request);
    }


    /** All members of a family (same PPP id) - consumed by the frontend getFamily(). */
    @GetMapping("/family/{pppId}")
    public List<BeneficiarySearchResponseDTO> family(@PathVariable String pppId) {
        return service.getFamily(pppId);
    }


    /**
     * Keyset (cursor) browse of the full beneficiary table. Index-friendly
     * pagination for the 2+ crore dataset: GET /beneficiary/records?cursor=&limit=
     * Omit cursor for the first page; pass the returned {@code cursor} for the next.
     */
    @GetMapping("/records")
    public PageResponseDTO<BeneficiarySearchResponseDTO> records(
            @RequestParam(value = "cursor", required = false) Long cursor,
            @RequestParam(value = "limit", required = false, defaultValue = "20") int limit) {
        return service.browse(cursor, limit);
    }
}
