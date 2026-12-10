package com.example.nirogi.beneficiary.controller;

import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.beneficiary.dto.FamilyExportFilterDTO;
import com.example.nirogi.beneficiary.service.BeneficiaryExportService;
import com.example.nirogi.beneficiary.service.FamilyExportContext;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

/**
 * Nodal Officer "download family list" feature: a district-scoped CSV export of the
 * PPP family/beneficiary roster (not a screening report). NODAL_OFFICER is always
 * pinned to their own district; SUPERADMIN/ADMIN may pick any district explicitly.
 * There is no "all districts" export given the beneficiary table's size (2+ crore rows).
 */
@RestController
@RequestMapping("/beneficiary/export")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('SUPERADMIN','ADMIN','NODAL_OFFICER')")
public class BeneficiaryExportController {

    private final BeneficiaryExportService exportService;

    @PostMapping("/family-list/csv")
    public ResponseEntity<StreamingResponseBody> familyListCsv(@RequestBody(required = false) FamilyExportFilterDTO filter) {
        String role = SecurityUtil.getCurrentUserRole();
        Long userId = SecurityUtil.getCurrentUserId();

        // Resolved before the streaming body starts, so an invalid district/income band
        // still gets a clean 400 instead of a silently truncated download.
        FamilyExportContext context = exportService.resolveContext(filter, role, userId);

        StreamingResponseBody body = out -> exportService.writeFamilyListCsv(context, out);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=family-list.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(body);
    }
}
