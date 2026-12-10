package com.example.nirogi.screening.service;

import com.example.nirogi.screening.dto.CreateLabOrderDTO;
import com.example.nirogi.screening.dto.LabOrderResponseDTO;
import com.example.nirogi.screening.dto.LabOrderViewDTO;
import com.example.nirogi.screening.dto.LabQueueItemDTO;
import com.example.nirogi.screening.dto.SubmitLabResultsDTO;

import java.util.List;

public interface LabWorkflowService {

	LabOrderResponseDTO createLabOrder(
            CreateLabOrderDTO request,
            Long userId
    );

	LabOrderViewDTO getLabTests(
	        String referenceId
	);

	LabOrderResponseDTO submitLabResults(
	        SubmitLabResultsDTO request,
	        Long userId
	);

	/** Pending lab orders (ORDERED / PARTIAL_COMPLETED) for the lab queue screen. */
	List<LabQueueItemDTO> getPendingQueue();

}
