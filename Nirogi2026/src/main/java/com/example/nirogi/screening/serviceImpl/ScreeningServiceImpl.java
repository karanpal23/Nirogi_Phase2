package com.example.nirogi.screening.serviceImpl;



import com.example.nirogi.beneficiary.entity.Beneficiary;
import com.example.nirogi.beneficiary.repository.BeneficiaryRepository;
import com.example.nirogi.screening.dto.*;
import com.example.nirogi.screening.entity.*;
import com.example.nirogi.screening.enums.*;
import com.example.nirogi.screening.repository.*;
import com.example.nirogi.screening.service.ScreeningService;
import com.example.nirogi.screening.util.ReferenceIdGenerator;
import com.example.nirogi.common.exception.ResourceNotFoundException;
import com.example.nirogi.screening.validator.ScreeningEligibilityValidator;
import com.example.nirogi.screeningdata.dto.SaveScreeningDataDTO;
import com.example.nirogi.screeningdata.service.ScreeningDataService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ScreeningServiceImpl
        implements ScreeningService {

    private final ScreeningRecordRepository screeningRepo;

    private final LabWorkflowRepository labRepo;

    private final ScreeningEligibilityValidator validator;

    private final ReferenceIdGenerator referenceIdGenerator;

    private final BeneficiaryRepository beneficiaryRepo;

    private final ScreeningDataService screeningDataService;

    // NOTE: The old "return existing if within 2 years" block has been removed.
    // ScreeningEligibilityValidator is the single source of truth for eligibility.
    // If the validator passes, we ALWAYS generate a fresh referenceId.


    @Override
    public ScreeningResponseDTO createScreening(
            CreateScreeningDTO request,
            Long doctorId
    ) {

        /*
            VALIDATE BENEFICIARY
         */

        ScreeningValidationResultDTO validation =
                validator.validate(
                        request.getMemberId()
                );

        Beneficiary beneficiary =
                validation.getBeneficiary();

        /*
            CREATE NEW SCREENING
            (eligibility already verified by ScreeningEligibilityValidator above)
         */

        String referenceId =
                referenceIdGenerator.generate();

        ScreeningStatus status =
                request.getLabRequired()
                        ?
                        ScreeningStatus.PENDING_LAB
                        :
                        ScreeningStatus.COMPLETED;

        ScreeningRecord screening =
                ScreeningRecord.builder()

                        .referenceId(
                                referenceId
                        )

                        .beneficiaryId(
                                beneficiary.getId()
                        )

                        .screeningCategory(
                                ScreeningCategory.valueOf(
                                        request.getCategory()
                                )
                        )

                        .eligibleScheme(
                                validation.getEligibleScheme()
                        )

                        .districtId(
                                request.getDistrictId()
                        )

                        .facilityId(
                                request.getFacilityId()
                        )

                        .doctorId(
                                doctorId
                        )

                        .labRequired(
                                request.getLabRequired()
                        )

                        .screeningDate(
                                LocalDateTime.now()
                        )

                        .labDueDate(
                                request.getLabRequired()
                                ?
                                LocalDateTime.now()
                                        .plusDays(7)
                                :
                                null
                        )

                        .status(
                                status
                        )

                        .completedAt(
                                request.getLabRequired()
                                ?
                                null
                                :
                                LocalDateTime.now()
                        )

                        .createdAt(
                                LocalDateTime.now()
                        )

                        .build();

        screeningRepo.save(screening);

        /*
            CREATE LAB WORKFLOW
         */

        if (request.getLabRequired()) {

            LabWorkflow workflow =
                    LabWorkflow.builder()

                            .screeningRecordId(
                                    screening.getId()
                            )

                            .labStatus(
                                    LabStatus.SENT
                            )

                            .sentAt(
                                    LocalDateTime.now()
                            )

                            .dueDate(
                                    LocalDateTime.now()
                                            .plusDays(7)
                            )

                            .enteredBy(
                                    doctorId
                            )

                            .build();

            labRepo.save(workflow);
        }

        return ScreeningResponseDTO
                .builder()

                .referenceId(
                        referenceId
                )

                .status(
                        status.name()
                )

                .eligibleScheme(
                        validation.getEligibleScheme()
                )

                .message(
                        "Screening created successfully"
                )

                .build();
    }


    @Override
    public ScreeningResponseDTO submitLabResult(
            LabResultDTO request,
            Long userId
    ) {

        ScreeningRecord screening =
                screeningRepo.findByReferenceId(
                        request.getReferenceId()
                ).orElseThrow(() ->
                        new ResourceNotFoundException("Screening record", request.getReferenceId())
                );

        screening.setStatus(
                ScreeningStatus.COMPLETED
        );

        screening.setCompletedAt(
                LocalDateTime.now()
        );

        screeningRepo.save(screening);

        return ScreeningResponseDTO
                .builder()

                .referenceId(
                        screening.getReferenceId()
                )

                .status(
                        ScreeningStatus.COMPLETED.name()
                )

                .message(
                        "Lab result submitted successfully"
                )

                .build();
    }


    @Transactional
    @Override
    public ScreeningResponseDTO createScreeningWithData(
            CreateScreeningWithDataDTO request,
            Long doctorId
    ) {

        CreateScreeningDTO createDTO = new CreateScreeningDTO();
        createDTO.setMemberId(request.getMemberId());
        createDTO.setCategory(request.getCategory());
        createDTO.setDistrictId(request.getDistrictId());
        createDTO.setFacilityId(request.getFacilityId());
        boolean hasLabTests = request.getLabTests() != null && !request.getLabTests().isEmpty();
        createDTO.setLabRequired(hasLabTests || Boolean.TRUE.equals(request.getLabRequired()));

        ScreeningResponseDTO created = createScreening(createDTO, doctorId);

        SaveScreeningDataDTO dataDTO = new SaveScreeningDataDTO();
        dataDTO.setReferenceId(created.getReferenceId());
        dataDTO.setHistorySection(request.getHistorySection());
        dataDTO.setGeneralExamSection(request.getGeneralExamSection());
        dataDTO.setSystemicSection(request.getSystemicSection());
        dataDTO.setMandatorySection(request.getMandatorySection());
        dataDTO.setDiagnosisSection(request.getDiagnosisSection());
        dataDTO.setPrescriptionSection(request.getPrescriptionSection());

        screeningDataService.saveScreeningData(dataDTO);

        return created;
    }


    @Override
    public List<ScreeningHistoryItemDTO> getHistoryByMemberId(String memberId) {

        Beneficiary beneficiary = beneficiaryRepo.findByMemberId(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("Beneficiary", memberId));

        return screeningRepo
                .findByBeneficiaryIdOrderByScreeningDateDesc(beneficiary.getId())
                .stream()
                .map(r -> ScreeningHistoryItemDTO.builder()
                        .referenceId(r.getReferenceId())
                        .category(r.getScreeningCategory() != null
                                ? r.getScreeningCategory().name() : null)
                        .status(r.getStatus() != null
                                ? r.getStatus().name() : null)
                        .screeningDate(r.getScreeningDate())
                        .build())
                .collect(Collectors.toList());
    }
}