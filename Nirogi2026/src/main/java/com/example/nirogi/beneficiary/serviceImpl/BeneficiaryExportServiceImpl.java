package com.example.nirogi.beneficiary.serviceImpl;

import com.example.nirogi.beneficiary.dto.FamilyExportFilterDTO;
import com.example.nirogi.beneficiary.repository.BeneficiaryExportRepository;
import com.example.nirogi.beneficiary.service.BeneficiaryExportService;
import com.example.nirogi.beneficiary.service.FamilyExportContext;
import com.example.nirogi.masterdata.entity.District;
import com.example.nirogi.masterdata.repository.DistrictRepository;
import com.example.nirogi.reports.exporter.StreamingCsvReportWriter;
import com.example.nirogi.user.entity.User;
import com.example.nirogi.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.OutputStream;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BeneficiaryExportServiceImpl implements BeneficiaryExportService {

    private static final String ROLE_NODAL_OFFICER = "NODAL_OFFICER";

    private static final List<String> INCOME_BANDS = Arrays.asList("UPTO_1_8L", "ABOVE_1_8_TO_3L", "OVERALL");

    private static final String[] HEADERS = {
            "PPP ID", "Name", "Gender", "Father/Husband Name", "Mobile Number",
            "DOB", "District", "Address", "Block/Town/City", "Ward/Village", "Income"
    };

    private final BeneficiaryExportRepository repository;
    private final UserRepository userRepository;
    private final DistrictRepository districtRepository;

    @Override
    public FamilyExportContext resolveContext(FamilyExportFilterDTO filter, String callerRole, Long callerId) {
        Long districtId = ROLE_NODAL_OFFICER.equals(callerRole)
                ? userRepository.findById(callerId).map(User::getDistrictId).orElse(null)
                : (filter == null ? null : filter.getDistrictId());

        if (districtId == null) {
            throw new IllegalArgumentException(ROLE_NODAL_OFFICER.equals(callerRole)
                    ? "Your user account has no district assigned - contact an admin."
                    : "District is required for the family list export.");
        }

        District district = districtRepository.findById(districtId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown district id: " + districtId));

        String incomeBand = (filter == null || filter.getIncomeBand() == null || filter.getIncomeBand().trim().isEmpty())
                ? "OVERALL" : filter.getIncomeBand().trim();
        if (!INCOME_BANDS.contains(incomeBand)) {
            throw new IllegalArgumentException("Unknown income band: " + incomeBand);
        }

        return new FamilyExportContext(district.getName(), incomeBand);
    }

    @Override
    public void writeFamilyListCsv(FamilyExportContext context, OutputStream out) {
        try (StreamingCsvReportWriter w = new StreamingCsvReportWriter(out, HEADERS)) {
            repository.streamFamilyList(context.getDistrictName(), context.getIncomeBand(),
                    rs -> w.writeRow(row(rs)));
            w.flush();
        } catch (IOException e) {
            throw new RuntimeException("Failed to stream family list CSV", e);
        }
    }

    private static String[] row(ResultSet rs) throws SQLException {
        java.sql.Date dob = rs.getDate("dateOfBirth");
        Object incomeObj = rs.getObject("income");
        return new String[]{
                nz(rs.getString("pppId")),
                joinNames(rs.getString("firstName"), rs.getString("lastName")),
                nz(rs.getString("gender")),
                joinNames(rs.getString("fatherHusbandFirstname"), rs.getString("fatherHusbandLastname")),
                nz(rs.getString("mobileNo")),
                dob == null ? "" : dob.toString(),
                nz(rs.getString("district")),
                nz(rs.getString("address")),
                nz(rs.getString("blockTownCity")),
                nz(rs.getString("wardVillage")),
                incomeObj == null ? "" : String.valueOf(rs.getDouble("income"))
        };
    }

    private static String joinNames(String first, String last) {
        return (nz(first) + " " + nz(last)).trim();
    }

    private static String nz(String s) { return s == null ? "" : s; }
}
