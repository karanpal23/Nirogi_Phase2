package com.example.nirogi.successstory.controller;

import com.example.nirogi.common.dto.PageResponseDTO;
import com.example.nirogi.masterdata.dto.MasterDataItemDTO;
import com.example.nirogi.masterdata.entity.District;
import com.example.nirogi.masterdata.repository.DistrictRepository;
import com.example.nirogi.successstory.dto.PublicSuccessStoryDTO;
import com.example.nirogi.successstory.service.SuccessStoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.MalformedURLException;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/public/success-stories")
@RequiredArgsConstructor
public class PublicSuccessStoryController {

    private final SuccessStoryService successStoryService;
    private final DistrictRepository districtRepository;

    @Value("${app.upload.dir:uploads/success-stories}")
    private String uploadDir;

    @GetMapping
    public ResponseEntity<PageResponseDTO<PublicSuccessStoryDTO>> getPublishedStories(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) Long districtId
    ) {
        return ResponseEntity.ok(successStoryService.getPublishedStories(page, size, districtId));
    }

    @GetMapping("/images/{filename:.+}")
    public ResponseEntity<Resource> serveImage(@PathVariable String filename) throws MalformedURLException {
        Path uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path filePath = uploadRoot.resolve(filename).normalize();
        if (!filePath.startsWith(uploadRoot)) {
            return ResponseEntity.badRequest().build();
        }
        Resource resource = new UrlResource(filePath.toUri());
        if (!resource.exists()) {
            return ResponseEntity.notFound().build();
        }

        String contentType = "image/jpeg";
        if (filename.endsWith(".png")) {
            contentType = "image/png";
        } else if (filename.endsWith(".webp")) {
            contentType = "image/webp";
        }

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                .body(resource);
    }

    @GetMapping("/districts")
    public ResponseEntity<List<MasterDataItemDTO>> getDistricts() {
        List<MasterDataItemDTO> districts = districtRepository.findAll().stream()
                .filter(d -> Boolean.TRUE.equals(d.getIsActive()))
                .map(d -> MasterDataItemDTO.builder().id(d.getId()).name(d.getName()).build())
                .collect(Collectors.toList());
        return ResponseEntity.ok(districts);
    }

    @GetMapping("/count")
    public ResponseEntity<Long> getPublishedCount() {
        return ResponseEntity.ok(successStoryService.getCountByStatus("PUBLISHED"));
    }
}
