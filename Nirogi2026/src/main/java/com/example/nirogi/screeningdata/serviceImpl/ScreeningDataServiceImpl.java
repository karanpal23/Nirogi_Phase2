package com.example.nirogi.screeningdata.serviceImpl;



import com.example.nirogi.common.exception.BusinessException;
import com.example.nirogi.screening.entity.ScreeningLabOrder;
import com.example.nirogi.screening.entity.ScreeningLabTest;
import com.example.nirogi.screening.entity.ScreeningRecord;
import com.example.nirogi.screening.enums.LabTestStatus;
import com.example.nirogi.screening.enums.ScreeningCategory;
import com.example.nirogi.screening.repository.ScreeningLabOrderRepository;
import com.example.nirogi.screening.repository.ScreeningLabTestRepository;

import com.example.nirogi.beneficiary.entity.Beneficiary;
import com.example.nirogi.beneficiary.repository.BeneficiaryRepository;
import com.example.nirogi.masterdata.entity.District;
import com.example.nirogi.masterdata.entity.Facility;
import com.example.nirogi.masterdata.repository.DistrictRepository;
import com.example.nirogi.masterdata.repository.FacilityRepository;

import com.example.nirogi.screeningdata.dto.*;
import com.example.nirogi.screeningdata.entity.*;
import com.example.nirogi.screeningdata.mapper.ScreeningDataMapper;
import com.example.nirogi.screeningdata.repository.*;
import com.example.nirogi.screeningdata.service.ScreeningDataService;
import com.example.nirogi.screeningdata.util.ClinicalIndicatorExtractor;
import com.example.nirogi.screeningdata.validator.ScreeningDataValidator;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;

import java.util.*;


@Service
@RequiredArgsConstructor
public class ScreeningDataServiceImpl
        implements ScreeningDataService {

    private final ScreeningDataValidator validator;

    private final ScreeningDataMapper mapper;

    private final ScreeningCat1Repository cat1Repo;
    private final ScreeningCat2Repository cat2Repo;
    private final ScreeningCat3Repository cat3Repo;
    private final ScreeningCat4Repository cat4Repo;
    private final ScreeningCat5Repository cat5Repo;
    private final ScreeningCat6Repository cat6Repo;

    private final ScreeningClinicalIndicatorRepository indicatorRepo;

    private final ClinicalIndicatorExtractor extractor;

    private final BeneficiaryRepository beneficiaryRepo;
    private final DistrictRepository districtRepo;
    private final FacilityRepository facilityRepo;

    private final ScreeningLabOrderRepository labOrderRepo;
    private final ScreeningLabTestRepository labTestRepo;
    private final ObjectMapper objectMapper;

    private static final Map<String, List<String>> LAB_TEST_FIELD_MAP;

    static {
        Map<String, List<String>> m = new LinkedHashMap<>();
        m.put("Hb", Collections.singletonList("Hb (in g/dl)"));
        m.put("TLC", Collections.singletonList("TLC (/cumm)"));
        m.put("DLC", Arrays.asList(
                "DLC – Neutrophils (in %)", "DLC – Lymphocytes (in %)",
                "DLC – Monocytes (in %)", "DLC – Eosinophils (in %)", "DLC – Basophils (in %)"));
        m.put("Packed Cell Volume", Collections.singletonList("Packed Cell Volume (in L/L)"));
        m.put("MCV", Collections.singletonList("Mean Corpuscular Volume (in fL)"));
        m.put("MCH", Collections.singletonList("Mean Corpuscular Hemoglobin (in pg)"));
        m.put("MCHC", Collections.singletonList("Mean Corpuscular Hemoglobin Concentration (in g/L)"));
        m.put("Platelet count", Collections.singletonList("Platelet count (per mm³)"));
        m.put("RDW-CV", Collections.singletonList("RDW-CV (in %)"));
        m.put("RDW-SD", Collections.singletonList("RDW-SD (in %)"));
        m.put("RBC count", Collections.singletonList("RBC count (in ul)"));
        m.put("RBS", Collections.singletonList("RBS (in mg/dL)"));
        m.put("Urine routine", Collections.singletonList("Urine routine examination"));
        m.put("Serum cholesterol", Collections.singletonList("Serum cholesterol (in mg/dL)"));
        m.put("Blood urea", Collections.singletonList("Blood urea (in mg/dL)"));
        m.put("Serum creatinine", Collections.singletonList("Serum creatinine (in mg/dL)"));
        m.put("TSH", Collections.singletonList("TSH (in mU/L)"));
        m.put("VIA/PAP smear (females)", Collections.singletonList("VIA/PAP smear (for females)"));
        LAB_TEST_FIELD_MAP = Collections.unmodifiableMap(m);
    }


    @Override
    public ScreeningDataResponseDTO saveScreeningData(
            SaveScreeningDataDTO request
    ) {

        ScreeningRecord screening =
                validator.validate(
                        request.getReferenceId()
                );

        /*
            CATEGORY DATA UPSERT
         */

        switch (screening.getScreeningCategory()) {

            case CAT1:

                upsertCat1(
                        screening,
                        request
                );

                break;

            case CAT2:

                upsertCat2(
                        screening,
                        request
                );

                break;

            case CAT3:

                upsertCat3(
                        screening,
                        request
                );

                break;

            case CAT4:

                upsertCat4(
                        screening,
                        request
                );

                break;

            case CAT5:

                upsertCat5(
                        screening,
                        request
                );

                break;

            case CAT6:

                upsertCat6(
                        screening,
                        request
                );

                break;
        }

        /*
            CLINICAL INDICATOR UPSERT
         */

        ScreeningClinicalIndicator extracted =
                extractor.extract(
                        screening,
                        request.getMandatorySection(),
                        request.getDiagnosisSection()
                );

        if (!indicatorRepo.findByScreeningRecordId(screening.getId()).isPresent()) {
            indicatorRepo.save(extracted);
        }

        return ScreeningDataResponseDTO
                .builder()

                .referenceId(
                        request.getReferenceId()
                )

                .message(
                        "Screening data saved successfully"
                )

                .build();
    }


    /*
    ============================================
                CATEGORY UPSERTS
    ============================================
     */

    private void upsertCat1(
            ScreeningRecord screening,
            SaveScreeningDataDTO request
    ) {

        if (cat1Repo.findByScreeningRecordId(screening.getId()).isPresent()) {
            throw new BusinessException(
                    "Screening data has already been submitted for this record and cannot be updated."
            );
        }

        cat1Repo.save(
                mapper.mapCat1(screening, request)
        );
    }


    private void upsertCat2(
            ScreeningRecord screening,
            SaveScreeningDataDTO request
    ) {

        if (cat2Repo.findByScreeningRecordId(screening.getId()).isPresent()) {
            throw new BusinessException(
                    "Screening data has already been submitted for this record and cannot be updated."
            );
        }

        cat2Repo.save(
                mapper.mapCat2(screening, request)
        );
    }


    private void upsertCat3(
            ScreeningRecord screening,
            SaveScreeningDataDTO request
    ) {

        if (cat3Repo.findByScreeningRecordId(screening.getId()).isPresent()) {
            throw new BusinessException(
                    "Screening data has already been submitted for this record and cannot be updated."
            );
        }

        cat3Repo.save(
                mapper.mapCat3(screening, request)
        );
    }


    private void upsertCat4(
            ScreeningRecord screening,
            SaveScreeningDataDTO request
    ) {

        if (cat4Repo.findByScreeningRecordId(screening.getId()).isPresent()) {
            throw new BusinessException(
                    "Screening data has already been submitted for this record and cannot be updated."
            );
        }

        cat4Repo.save(
                mapper.mapCat4(screening, request)
        );
    }


    private void upsertCat5(
            ScreeningRecord screening,
            SaveScreeningDataDTO request
    ) {

        if (cat5Repo.findByScreeningRecordId(screening.getId()).isPresent()) {
            throw new BusinessException(
                    "Screening data has already been submitted for this record and cannot be updated."
            );
        }

        cat5Repo.save(
                mapper.mapCat5(screening, request)
        );
    }


    private void upsertCat6(
            ScreeningRecord screening,
            SaveScreeningDataDTO request
    ) {

        if (cat6Repo.findByScreeningRecordId(screening.getId()).isPresent()) {
            throw new BusinessException(
                    "Screening data has already been submitted for this record and cannot be updated."
            );
        }

        cat6Repo.save(
                mapper.mapCat6(screening, request)
        );
    }


    @Override
    public ScreeningDataViewDTO getScreeningData(
            String referenceId
    ) {

    	System.out.println("ref id "+ referenceId);
        ScreeningRecord screening =
                validator.validate(referenceId);
        

        ScreeningDataViewDTO.ScreeningDataViewDTOBuilder response =
                ScreeningDataViewDTO
                        .builder()

                        .referenceId(referenceId)

                        .category(
                                screening.getScreeningCategory()
                                        .name()
                        );

        if (screening.getBeneficiaryId() != null) {
            beneficiaryRepo.findById(screening.getBeneficiaryId())
                    .ifPresent(b -> {
                        response.memberId(b.getMemberId())
                                .pppId(b.getPppId())
                                .firstName(b.getFirstName())
                                .lastName(b.getLastName())
                                .age(b.getAge())
                                .dateOfBirth(
                                        b.getDateOfBirth() != null
                                                ? b.getDateOfBirth().toString()
                                                : null
                                )
                                .gender(b.getGender());
                    });
        }

        if (screening.getDistrictId() != null) {
            districtRepo.findById(screening.getDistrictId())
                    .ifPresent(d -> response.districtName(d.getName()));
        }

        if (screening.getFacilityId() != null) {
            facilityRepo.findById(screening.getFacilityId())
                    .ifPresent(f -> response.facilityName(f.getName()));
        }

        switch (
                screening.getScreeningCategory()
        ) {

            case CAT1:

                ScreeningCat1 cat1 =
                        cat1Repo
                        .findByScreeningRecordId(
                                screening.getId()
                        )
                        .orElse(null);

                if (cat1 != null) {

                    response
                            .historySection(
                                    cat1.getHistorySection()
                            )

                            .generalExamSection(
                                    cat1.getGeneralExamSection()
                            )

                            .systemicSection(
                                    cat1.getSystemicSection()
                            )

                            .mandatorySection(
                                    cat1.getMandatorySection()
                            )

                            .diagnosisSection(
                                    cat1.getDiagnosisSection()
                            )

                            .prescriptionSection(
                                    cat1.getPrescriptionSection()
                            );
                }

                break;


            case CAT2:

                ScreeningCat2 cat2 =
                        cat2Repo
                        .findByScreeningRecordId(
                                screening.getId()
                        )
                        .orElse(null);

                if (cat2 != null) {

                    response
                            .historySection(
                                    cat2.getHistorySection()
                            )

                            .generalExamSection(
                                    cat2.getGeneralExamSection()
                            )

                            .systemicSection(
                                    cat2.getSystemicSection()
                            )

                            .mandatorySection(
                                    cat2.getMandatorySection()
                            )

                            .diagnosisSection(
                                    cat2.getDiagnosisSection()
                            )

                            .prescriptionSection(
                                    cat2.getPrescriptionSection()
                            );
                }

                break;


            case CAT3:

                ScreeningCat3 cat3 =
                        cat3Repo
                        .findByScreeningRecordId(
                                screening.getId()
                        )
                        .orElse(null);

                if (cat3 != null) {

                    response
                            .historySection(
                                    cat3.getHistorySection()
                            )

                            .generalExamSection(
                                    cat3.getGeneralExamSection()
                            )

                            .systemicSection(
                                    cat3.getSystemicSection()
                            )

                            .mandatorySection(
                                    cat3.getMandatorySection()
                            )

                            .diagnosisSection(
                                    cat3.getDiagnosisSection()
                            )

                            .prescriptionSection(
                                    cat3.getPrescriptionSection()
                            );
                }

                break;


            case CAT4:

                ScreeningCat4 cat4 =
                        cat4Repo
                        .findByScreeningRecordId(
                                screening.getId()
                        )
                        .orElse(null);

                if (cat4 != null) {

                    response
                            .historySection(
                                    cat4.getHistorySection()
                            )

                            .generalExamSection(
                                    cat4.getGeneralExamSection()
                            )

                            .systemicSection(
                                    cat4.getSystemicSection()
                            )

                            .mandatorySection(
                                    cat4.getMandatorySection()
                            )

                            .diagnosisSection(
                                    cat4.getDiagnosisSection()
                            )

                            .prescriptionSection(
                                    cat4.getPrescriptionSection()
                            );
                }

                break;


            case CAT5:

                ScreeningCat5 cat5 =
                        cat5Repo
                        .findByScreeningRecordId(
                                screening.getId()
                        )
                        .orElse(null);
                System.out.println("screening id: "+screening.getId());

                if (cat5 != null) {

                    response
                            .historySection(
                                    cat5.getHistorySection()
                            )

                            .generalExamSection(
                                    cat5.getGeneralExamSection()
                            )

                            .systemicSection(
                                    cat5.getSystemicSection()
                            )

                            .mandatorySection(
                                    cat5.getMandatorySection()
                            )

                            .diagnosisSection(
                                    cat5.getDiagnosisSection()
                            )

                            .prescriptionSection(
                                    cat5.getPrescriptionSection()
                            );
                }

                break;


            case CAT6:

                ScreeningCat6 cat6 =
                        cat6Repo
                        .findByScreeningRecordId(
                                screening.getId()
                        )
                        .orElse(null);

                if (cat6 != null) {

                    response
                            .historySection(
                                    cat6.getHistorySection()
                            )

                            .generalExamSection(
                                    cat6.getGeneralExamSection()
                            )

                            .systemicSection(
                                    cat6.getSystemicSection()
                            )

                            .mandatorySection(
                                    cat6.getMandatorySection()
                            )

                            .diagnosisSection(
                                    cat6.getDiagnosisSection()
                            )

                            .prescriptionSection(
                                    cat6.getPrescriptionSection()
                            );
                }

                break;
        }

        ScreeningDataViewDTO result = response.build();
        result.setMandatorySection(
                mergeLabResults(screening.getReferenceId(), result.getMandatorySection())
        );
        return result;
    }


    private String mergeLabResults(String referenceId, String mandatoryJson) {
        Optional<ScreeningLabOrder> orderOpt = labOrderRepo.findByReferenceId(referenceId);
        if (!orderOpt.isPresent()) {
            return mandatoryJson;
        }

        List<ScreeningLabTest> tests = labTestRepo.findByLabOrderId(orderOpt.get().getId());
        if (tests.isEmpty()) {
            return mandatoryJson;
        }

        Map<String, String> completedResults = new LinkedHashMap<>();
        for (ScreeningLabTest test : tests) {
            if (test.getStatus() == LabTestStatus.COMPLETED
                    && test.getResultValue() != null
                    && !test.getResultValue().isEmpty()) {
                List<String> fieldNames = LAB_TEST_FIELD_MAP.get(test.getTestCode());
                if (fieldNames != null) {
                    for (String fieldName : fieldNames) {
                        completedResults.put(fieldName, test.getResultValue());
                    }
                }
            }
        }

        if (completedResults.isEmpty()) {
            return mandatoryJson;
        }

        try {
            TypeReference<Map<String, Object>> mapType = new TypeReference<Map<String, Object>>() {};
            Map<String, Object> outer = (mandatoryJson != null && !mandatoryJson.isEmpty())
                    ? objectMapper.readValue(mandatoryJson, mapType)
                    : new LinkedHashMap<>();

            for (Map.Entry<String, Object> entry : outer.entrySet()) {
                if (entry.getValue() instanceof Map) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> sectionFields = (Map<String, Object>) entry.getValue();
                    for (Map.Entry<String, String> lab : completedResults.entrySet()) {
                        if (sectionFields.containsKey(lab.getKey())) {
                            Object existing = sectionFields.get(lab.getKey());
                            if (existing == null || existing.toString().isEmpty()) {
                                sectionFields.put(lab.getKey(), lab.getValue());
                            }
                        }
                    }
                }
            }

            return objectMapper.writeValueAsString(outer);
        } catch (Exception e) {
            return mandatoryJson;
        }
    }
}