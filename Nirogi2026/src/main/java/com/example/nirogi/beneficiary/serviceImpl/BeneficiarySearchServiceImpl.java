package com.example.nirogi.beneficiary.serviceImpl;


import com.example.nirogi.beneficiary.dto.*;
import com.example.nirogi.beneficiary.entity.Beneficiary;
import com.example.nirogi.beneficiary.repository.BeneficiarySearchRepository;
import com.example.nirogi.beneficiary.service.BeneficiarySearchService;
import com.example.nirogi.common.dto.PageResponseDTO;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BeneficiarySearchServiceImpl
        implements BeneficiarySearchService {

    private static final int DEFAULT_PAGE = 0;
    private static final int DEFAULT_SIZE = 20;
    private static final int MAX_SIZE = 100;

    private final BeneficiarySearchRepository repository;


    /* ---------------- Paged, DTO-projected search (preferred) ---------------- */

    @Override
    @Transactional(readOnly = true)
    public PageResponseDTO<BeneficiarySearchResponseDTO> searchBeneficiaryPaged(
            SearchBeneficiaryDTO request) {

        int page = request.getPage() == null || request.getPage() < 0
                ? DEFAULT_PAGE : request.getPage();
        int size = request.getSize() == null || request.getSize() <= 0
                ? DEFAULT_SIZE : Math.min(request.getSize(), MAX_SIZE);

        Pageable pageable = PageRequest.of(page, size);

        Page<BeneficiarySearchResponseDTO> result;

        if (request.getPppId() != null && !request.getPppId().trim().isEmpty()) {
            result = repository.searchByPppIdPaged(
                    request.getDistrictId(),
                    request.getPppId().trim(),
                    pageable);
        } else {
            // Name-prefix + mobile path. Guard against an empty prefix turning
            // this into an unbounded scan: require at least the mobile number.
            String firstName = request.getFirstName() == null ? "" : request.getFirstName().trim();
            result = repository.searchByNamePrefixAndMobilePaged(
                    request.getDistrictId(),
                    firstName,
                    request.getMobileNo(),
                    pageable);
        }

        return PageResponseDTO.of(result);
    }


    /* ---------------- Family lookup ---------------- */

    @Override
    @Transactional(readOnly = true)
    public List<BeneficiarySearchResponseDTO> getFamily(String pppId) {
        if (pppId == null || pppId.trim().isEmpty()) {
            throw new IllegalArgumentException("pppId is required");
        }
        return repository.findFamilyByPppId(pppId.trim());
    }


    /* ---------------- Keyset browse of the full table ---------------- */

    @Override
    @Transactional(readOnly = true)
    public PageResponseDTO<BeneficiarySearchResponseDTO> browse(Long cursor, int limit) {
        int size = limit <= 0 ? DEFAULT_SIZE : Math.min(limit, MAX_SIZE);

        // Fetch one extra row to detect whether a further page exists.
        Pageable pageable = PageRequest.of(0, size + 1);
        List<BeneficiarySearchResponseDTO> rows =
                new ArrayList<>(repository.browseAfterId(cursor, pageable));

        boolean hasNext = rows.size() > size;
        if (hasNext) {
            rows = new ArrayList<>(rows.subList(0, size));
        }

        String nextCursor = rows.isEmpty()
                ? null
                : String.valueOf(rows.get(rows.size() - 1).getBeneficiaryId());

        return PageResponseDTO.keyset(rows, size, hasNext, nextCursor);
    }


    /* ---------------- Deprecated unpaged variant (unchanged behavior) ---------------- */

    @Override
    @Deprecated
    @Transactional(readOnly = true)
    public List<BeneficiarySearchResponseDTO> searchBeneficiary(SearchBeneficiaryDTO request) {

        List<Beneficiary> beneficiaries;

        if (request.getPppId() != null && !request.getPppId().isEmpty()) {
            beneficiaries = repository.searchByPppId(request.getDistrictId(), request.getPppId());
        } else {
            beneficiaries = repository.searchByNameAndMobile(
                    request.getDistrictId(), request.getFirstName(), request.getMobileNo());
        }

        return beneficiaries.stream()
                .map(this::mapResponse)
                .collect(Collectors.toList());
    }

    private BeneficiarySearchResponseDTO mapResponse(Beneficiary b) {
        return BeneficiarySearchResponseDTO.builder()
                .beneficiaryId(b.getId())
                .memberId(b.getMemberId())
                .pppId(b.getPppId())
                .firstName(b.getFirstName())
                .lastName(b.getLastName())
                .fatherHusbandFirstname(b.getFatherHusbandFirstname())
                .dateOfBirth(b.getDateOfBirth())
                .gender(b.getGender())
                .mobileNo(b.getMobileNo())
                .district(String.valueOf(b.getDistrict()))
                .income(b.getIncome())
                .build();
    }
}
