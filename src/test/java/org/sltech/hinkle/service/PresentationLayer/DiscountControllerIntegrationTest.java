package org.sltech.hinkle.service.PresentationLayer;


import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.DiscountRepository;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import com.google.firebase.auth.FirebaseAuth;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc(addFilters = false)
@ActiveProfiles("test")
@Transactional
class DiscountControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ServiceRepository serviceRepository;

    @Autowired
    private DiscountRepository discountRepository;

    @MockitoBean
    private FirebaseAuth firebaseAuth;

    private UUID serviceId;

    @BeforeEach
    void setUp() {
        Service service = new Service();
        service.setName("Test service");
        service.setSummary("Test summary");
        service.setDescription("Test description");
        service.setMinDuration(30);
        service.setMaxDuration(60);

        serviceId = serviceRepository.saveAndFlush(service).getId();
    }

    @Test
    void discountEndpoints_shouldCompleteFullLifecycle() throws Exception {

        // Create discount
        String request = """
                {
                    "percentageOff": 15.00,
                    "description": "Summer promotion",
                    "startDate": "2026-06-01",
                    "endDate": "2026-06-30",
                    "serviceIds": ["%s"]
                }
                """.formatted(serviceId);

        String response = mockMvc.perform(post("/api/services/discounts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.percentageOff").value(15.00))
                .andExpect(jsonPath("$.description").value("Summer promotion"))
                .andExpect(jsonPath("$.active").value(false))
                .andExpect(jsonPath("$.serviceIds[0]").value(serviceId.toString()))
                .andReturn()
                .getResponse()
                .getContentAsString();

        String discountIdValue = JsonPath.read(response, "$.discountId");
        UUID discountId = UUID.fromString(discountIdValue);

        // Get discount by ID
        mockMvc.perform(get("/api/services/discounts/{discountId}", discountId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.discountId").value(discountId.toString()));

        // Get all discounts
        mockMvc.perform(get("/api/services/discounts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        // Update discount
        String updatedRequest = """
                {
                    "percentageOff": 20.00,
                    "description": "Updated promotion",
                    "startDate": "2026-06-01",
                    "endDate": "2026-06-30",
                    "serviceIds": ["%s"]
                }
                """.formatted(serviceId);

        mockMvc.perform(put("/api/services/discounts/{discountId}", discountId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatedRequest))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.percentageOff").value(20.00))
                .andExpect(jsonPath("$.description").value("Updated promotion"));

        // Activate discount
        mockMvc.perform(patch("/api/services/discounts/{discountId}/active", discountId)
                        .param("active", "true"))
                .andExpect(status().isNoContent());

        assertTrue(discountRepository.findById(discountId)
                .orElseThrow().isActive());

        // Deactivate discount
        mockMvc.perform(patch("/api/services/discounts/{discountId}/active", discountId)
                        .param("active", "false"))
                .andExpect(status().isNoContent());

        // Delete discount
        mockMvc.perform(delete("/api/services/discounts/{discountId}", discountId))
                .andExpect(status().isNoContent());

        assertFalse(discountRepository.existsById(discountId));
        assertTrue(serviceRepository.existsById(serviceId));
    }
}

