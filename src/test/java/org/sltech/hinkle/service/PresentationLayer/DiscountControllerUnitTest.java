package org.sltech.hinkle.service.PresentationLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.services.BusinessLayer.ServiceService;
import org.sltech.hinkle.services.PresentationLayer.DiscountRequestModel;
import org.sltech.hinkle.services.PresentationLayer.DiscountResponseModel;
import org.sltech.hinkle.services.PresentationLayer.ServiceController;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class DiscountControllerUnitTest {

    @Mock
    private ServiceService serviceService;

    @InjectMocks
    private ServiceController controller;

    private MockMvc mockMvc;
    private UUID discountId;
    private UUID serviceId;
    private DiscountResponseModel response;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders
                .standaloneSetup(controller)
                .build();

        discountId = UUID.randomUUID();
        serviceId = UUID.randomUUID();

        response = new DiscountResponseModel(
                discountId,
                new BigDecimal("15.00"),
                "Summer promotion",
                LocalDate.of(2026, 6, 1),
                LocalDate.of(2026, 6, 30),
                false,
                List.of(serviceId)
        );
    }

    @Test
    void getAllDiscounts_shouldReturn200() throws Exception {
        when(serviceService.getAllDiscounts())
                .thenReturn(List.of(response));

        mockMvc.perform(get("/api/services/discounts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].discountId")
                        .value(discountId.toString()))
                .andExpect(jsonPath("$[0].description")
                        .value("Summer promotion"))
                .andExpect(jsonPath("$[0].percentageOff")
                        .value(15.00));

        verify(serviceService).getAllDiscounts();
    }

    @Test
    void getDiscountById_shouldReturn200() throws Exception {
        when(serviceService.getDiscountById(discountId))
                .thenReturn(response);

        mockMvc.perform(get(
                        "/api/services/discounts/{discountId}",
                        discountId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.discountId")
                        .value(discountId.toString()))
                .andExpect(jsonPath("$.active").value(false));

        verify(serviceService).getDiscountById(discountId);
    }

    @Test
    void createDiscount_shouldReturn201() throws Exception {
        when(serviceService.createDiscount(
                org.mockito.ArgumentMatchers.any(DiscountRequestModel.class)))
                .thenReturn(response);

        mockMvc.perform(post("/api/services/discounts")
                        .contentType("application/json")
                        .content("""
                                {
                                    "percentageOff": 15.00,
                                    "description": "Summer promotion",
                                    "startDate": "2026-06-01",
                                    "endDate": "2026-06-30",
                                    "serviceIds": ["%s"]
                                }
                                """.formatted(serviceId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.discountId")
                        .value(discountId.toString()));

        verify(serviceService).createDiscount(
                org.mockito.ArgumentMatchers.any(DiscountRequestModel.class));
    }

    @Test
    void updateDiscount_shouldReturn200() throws Exception {
        when(serviceService.updateDiscount(
                eq(discountId),
                org.mockito.ArgumentMatchers.any(DiscountRequestModel.class)))
                .thenReturn(response);

        mockMvc.perform(put(
                        "/api/services/discounts/{discountId}",
                        discountId)
                        .contentType("application/json")
                        .content("""
                                {
                                    "percentageOff": 15.00,
                                    "description": "Summer promotion",
                                    "startDate": "2026-06-01",
                                    "endDate": "2026-06-30",
                                    "serviceIds": ["%s"]
                                }
                                """.formatted(serviceId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.description")
                        .value("Summer promotion"));

        verify(serviceService).updateDiscount(
                eq(discountId),
                org.mockito.ArgumentMatchers.any(DiscountRequestModel.class));
    }

    @Test
    void setDiscountActive_shouldReturn204() throws Exception {
        mockMvc.perform(patch(
                        "/api/services/discounts/{discountId}/active",
                        discountId)
                        .param("active", "true"))
                .andExpect(status().isNoContent());

        verify(serviceService).setDiscountActive(discountId, true);
    }

    @Test
    void deleteDiscount_shouldReturn204() throws Exception {
        mockMvc.perform(delete(
                        "/api/services/discounts/{discountId}",
                        discountId))
                .andExpect(status().isNoContent());

        verify(serviceService).deleteDiscount(discountId);
    }


}

