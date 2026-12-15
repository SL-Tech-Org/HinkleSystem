package org.sltech.hinkle.service.PresentationLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.services.BusinessLayer.ServiceService;
import org.sltech.hinkle.services.PresentationLayer.ServiceController;
import org.sltech.hinkle.services.PresentationLayer.ServiceDetailsResponseModel;
import org.sltech.hinkle.services.PresentationLayer.ServiceSummaryResponseModel;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
public class ServiceControllerTest {

    @Mock
    private ServiceService serviceService;

    @InjectMocks
    private ServiceController controller;

    private MockMvc mockMvc;

    private UUID serviceId;
    private ServiceSummaryResponseModel summary;
    private ServiceDetailsResponseModel details;

    @BeforeEach
    void setUp() {

        mockMvc = MockMvcBuilders
                .standaloneSetup(controller)
                .build();

        serviceId = UUID.randomUUID();

        summary = new ServiceSummaryResponseModel(
                serviceId,
                "Exterior Wash",
                "Exterior hand wash"
        );

        details = new ServiceDetailsResponseModel(
                serviceId,
                "Exterior Wash",
                "Exterior hand wash",
                "Complete exterior cleaning",
                List.of("Wheel cleaning", "Window cleaning")
        );
    }

    @Test
    void servesJpegWithTheStoredBytesAndContentType() throws Exception {
        byte[] image;
        try (var stream = getClass().getResourceAsStream("/service-images/v8/exterior-wash.jpg")) {
            image = java.util.Objects.requireNonNull(stream).readAllBytes();
        }
        when(serviceService.getServiceImage(serviceId))
                .thenReturn("data:image/jpeg;base64," + java.util.Base64.getEncoder().encodeToString(image));

        mockMvc.perform(get("/api/services/{serviceId}/image", serviceId))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(content().bytes(image));
    }

    @Test
    void getAllActiveServices_shouldReturn200() throws Exception {

        when(serviceService.getAllActiveServices())
                .thenReturn(List.of(summary));

        mockMvc.perform(get("/api/services"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].serviceId")
                        .value(serviceId.toString()))
                .andExpect(jsonPath("$[0].name")
                        .value("Exterior Wash"))
                .andExpect(jsonPath("$[0].summary")
                        .value("Exterior hand wash"));

        verify(serviceService).getAllActiveServices();
    }

    @Test
    void getAllActiveServices_whenEmpty_shouldReturnEmptyArray()
            throws Exception {

        when(serviceService.getAllActiveServices())
                .thenReturn(List.of());

        mockMvc.perform(get("/api/services"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        verify(serviceService).getAllActiveServices();
    }

    @Test
    void getServiceById_whenServiceExists_shouldReturn200()
            throws Exception {

        when(serviceService.getServiceById(serviceId))
                .thenReturn(details);

        mockMvc.perform(get("/api/services/{serviceId}", serviceId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.serviceId")
                        .value(serviceId.toString()))
                .andExpect(jsonPath("$.name")
                        .value("Exterior Wash"))
                .andExpect(jsonPath("$.description")
                        .value("Complete exterior cleaning"))
                .andExpect(jsonPath("$.inclusions.length()")
                        .value(2));

        verify(serviceService).getServiceById(serviceId);
    }

    @Test
    void getServiceById_whenServiceNotFound_shouldReturn404()
            throws Exception {

        when(serviceService.getServiceById(serviceId))
                .thenThrow(new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Service not found or unavailable."
                ));

        mockMvc.perform(get("/api/services/{serviceId}", serviceId))
                .andExpect(status().isNotFound());

        verify(serviceService).getServiceById(serviceId);
    }

    @Test
    void getServiceById_whenInvalidUUID_shouldReturn400()
            throws Exception {

        mockMvc.perform(get("/api/services/invalid-id"))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(serviceService);
    }
}
