package com.example.nirogi.masterdata.importer;


import com.example.nirogi.masterdata.dto.ImportResultDTO;
import com.example.nirogi.masterdata.entity.District;
import com.example.nirogi.masterdata.entity.Facility;
import com.example.nirogi.masterdata.entity.FacilityType;
import com.example.nirogi.masterdata.repository.DistrictRepository;
import com.example.nirogi.masterdata.repository.FacilityRepository;
import com.example.nirogi.masterdata.repository.FacilityTypeRepository;
import com.example.nirogi.masterdata.util.CodeGenerator;
import com.example.nirogi.masterdata.util.CsvParserUtil;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.*;

@Component
@RequiredArgsConstructor
public class MasterDataCsvImporter {

    private final CsvParserUtil parser;
    private final DistrictRepository districtRepo;
    private final FacilityRepository facilityRepo;
    private final FacilityTypeRepository facilityTypeRepo;
    private final CodeGenerator codeGenerator;

    public ImportResultDTO importDistricts(
            MultipartFile file,
            Long adminId
    ) throws Exception {

        List<String[]> rows = parser.parse(file);

        int success = 0;
        List<String> errors = new ArrayList<>();

        for (String[] row : rows) {

            try {

                String name = row[0].trim();

                if (districtRepo.existsByNameIgnoreCase(name)) {
                    continue;
                }

                long seq = districtRepo.count() + 1;

                String code =
                        codeGenerator.generateDistrictCode(name, seq);

                while (districtRepo.existsByDistrictCode(code)) {

                    seq++;

                    code = codeGenerator.generateDistrictCode(name, seq);
                }

                District d = District.builder()
                        .name(name)
                        .districtCode(code)
                        .createdBy(adminId)
                        .createdAt(LocalDateTime.now())
                        .isActive(true)
                        .build();

                districtRepo.save(d);

                success++;

            } catch (Exception ex) {

                errors.add(Arrays.toString(row));
            }
        }

        return ImportResultDTO.builder()
                .totalRecords(rows.size())
                .successCount(success)
                .failedCount(rows.size() - success)
                .errors(errors)
                .build();
    }

    /*
     ============================================================
     IMPORT FACILITIES
     CSV columns: name, districtName, facilityTypeCode
     ============================================================
     */
    public ImportResultDTO importFacilities(
            MultipartFile file,
            Long adminId
    ) throws Exception {

        List<String[]> rows = parser.parse(file);

        int success = 0;
        List<String> errors = new ArrayList<>();

        for (String[] row : rows) {

            try {

                if (row.length < 3) {
                    errors.add(Arrays.toString(row) + " -> missing columns");
                    continue;
                }

                String name = row[0].trim();
                String districtName = row[1].trim();
                String facilityTypeCode = row[2].trim();

                District district = districtRepo
                        .findByNameIgnoreCase(districtName)
                        .orElse(null);

                if (district == null) {
                    errors.add(Arrays.toString(row) + " -> district not found");
                    continue;
                }

                FacilityType ft = facilityTypeRepo
                        .findByCodeIgnoreCase(facilityTypeCode)
                        .orElse(null);

                if (ft == null) {
                    errors.add(Arrays.toString(row) + " -> facility type not found");
                    continue;
                }

                long seq = facilityRepo.count() + 1;

                String code = codeGenerator.generateFacilityCode(
                        ft.getCode(),
                        district.getDistrictCode(),
                        seq
                );

                while (facilityRepo.existsByFacilityCode(code)) {
                    seq++;
                    code = codeGenerator.generateFacilityCode(
                            ft.getCode(),
                            district.getDistrictCode(),
                            seq
                    );
                }

                Facility f = Facility.builder()
                        .name(name)
                        .districtId(district.getId())
                        .facilityTypeId(ft.getId())
                        .facilityCode(code)
                        .createdBy(adminId)
                        .createdAt(LocalDateTime.now())
                        .isActive(true)
                        .build();

                facilityRepo.save(f);

                success++;

            } catch (Exception ex) {

                errors.add(Arrays.toString(row));
            }
        }

        return ImportResultDTO.builder()
                .totalRecords(rows.size())
                .successCount(success)
                .failedCount(rows.size() - success)
                .errors(errors)
                .build();
    }
}
