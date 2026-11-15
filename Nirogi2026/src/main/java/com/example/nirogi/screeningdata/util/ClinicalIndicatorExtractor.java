package com.example.nirogi.screeningdata.util;


import com.example.nirogi.screening.entity.ScreeningRecord;
import com.example.nirogi.screeningdata.entity.ScreeningClinicalIndicator;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

@Component
public class ClinicalIndicatorExtractor {

    private final ObjectMapper mapper =
            new ObjectMapper();

    /**
     * Maps the Angular multi-select's display labels (Diagnosis field, category-form-fields.ts
     * DIAGNOSIS_OPTIONS) to the DiagnosisCode enum names stored server-side.
     */
    private static final Map<String, String> DIAGNOSIS_LABEL_TO_CODE = new LinkedHashMap<>();

    static {
        DIAGNOSIS_LABEL_TO_CODE.put("Anemia", "ANEMIA");
        DIAGNOSIS_LABEL_TO_CODE.put("Malnourishment", "MALNOURISHMENT");
        DIAGNOSIS_LABEL_TO_CODE.put("Low Birth Weight", "LOW_BIRTH_WEIGHT");
        DIAGNOSIS_LABEL_TO_CODE.put("Tuberculosis", "TUBERCULOSIS");
        DIAGNOSIS_LABEL_TO_CODE.put("Carcinoma", "CARCINOMA");
        DIAGNOSIS_LABEL_TO_CODE.put("Diabetes Mellitus", "DIABETES_MELLITUS");
        DIAGNOSIS_LABEL_TO_CODE.put("Hypertension", "HYPERTENSION");
        DIAGNOSIS_LABEL_TO_CODE.put("Cardiac Disease", "CARDIAC_DISEASE");
        DIAGNOSIS_LABEL_TO_CODE.put("Stroke", "STROKE");
        DIAGNOSIS_LABEL_TO_CODE.put("None", "NONE");
        DIAGNOSIS_LABEL_TO_CODE.put("Other", "OTHERS");
    }


    public ScreeningClinicalIndicator extract(
            ScreeningRecord screening,
            String mandatoryJson,
            String diagnosisJson
    ) {

        try {

            JsonNode mandatory =
                    mapper.readTree(
                            mandatoryJson
                    );

            JsonNode diagnosis =
                    mapper.readTree(
                            diagnosisJson
                    );

            // The Angular form nests every field under its own section name; Diagnosis,
            // National health programs and Reason for refer all live in the "Diagnosis" section.
            JsonNode diagnosisSection = diagnosis.path("Diagnosis");

            Set<String> selectedCodes = new LinkedHashSet<>();
            for (JsonNode label : diagnosisSection.path("Diagnosis")) {
                String code = DIAGNOSIS_LABEL_TO_CODE.get(label.asText(""));
                if (code != null) {
                    selectedCodes.add(code);
                }
            }
            if (selectedCodes.isEmpty()) {
                selectedCodes.add("NONE");
            }

            String diagnosisCode = String.join(",", selectedCodes);
            String otherDiagnosis =
                    diagnosisSection.path("Other disease / diagnosis notes")
                            .asText(null);

            return ScreeningClinicalIndicator
                    .builder()

                    .screeningRecordId(
                            screening.getId()
                    )

                    .beneficiaryId(
                            screening.getBeneficiaryId()
                    )

                    .hb(
                            getDouble(
                                    mandatory,
                                    "hb"
                            )
                    )

                    .tlc(
                            getDouble(
                                    mandatory,
                                    "tlc"
                            )
                    )

                    .rbs(
                            getDouble(
                                    mandatory,
                                    "rbs"
                            )
                    )

                    .serumCholesterol(
                            getDouble(
                                    mandatory,
                                    "serumCholesterol"
                            )
                    )

                    .bloodUrea(
                            getDouble(
                                    mandatory,
                                    "bloodUrea"
                            )
                    )

                    .serumCreatinine(
                            getDouble(
                                    mandatory,
                                    "serumCreatinine"
                            )
                    )

                    .tsh(
                            getDouble(
                                    mandatory,
                                    "tsh"
                            )
                    )

                    .diagnosisCode(
                            diagnosisCode
                    )

                    /*
                        FLAGS — one per selected diagnosis; several can be true at once
                        now that Diagnosis is a multi-select.
                     */

                    .anemiaFlag(selectedCodes.contains("ANEMIA"))
                    .malnourishmentFlag(selectedCodes.contains("MALNOURISHMENT"))
                    .lowBirthWeightFlag(selectedCodes.contains("LOW_BIRTH_WEIGHT"))
                    .tuberculosisFlag(selectedCodes.contains("TUBERCULOSIS"))
                    .carcinomaFlag(selectedCodes.contains("CARCINOMA"))
                    .diabetesFlag(selectedCodes.contains("DIABETES_MELLITUS"))
                    .hypertensionFlag(selectedCodes.contains("HYPERTENSION"))
                    .cardiacDiseaseFlag(selectedCodes.contains("CARDIAC_DISEASE"))
                    .strokeFlag(selectedCodes.contains("STROKE"))

                    .otherDiagnosis(
                            otherDiagnosis
                    )

                    .createdAt(
                            LocalDateTime.now()
                    )

                    .build();

        } catch (Exception ex) {

            throw new RuntimeException(
                    "Failed to extract indicators"
            );
        }
    }


    private Double getDouble(
            JsonNode node,
            String field
    ) {

        if (!node.has(field)) {

            return null;
        }

        return node.get(field)
                .asDouble();
    }
}
