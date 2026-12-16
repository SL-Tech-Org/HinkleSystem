package org.sltech.hinkle.service.DataMapperLayer;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.Discount;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataMapper.DiscountMapper;
import org.sltech.hinkle.services.PresentationLayer.DiscountResponseModel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

class DiscountMapperTest {

    private DiscountMapper mapper;
    private Discount discount;
    private UUID discountId;
    private UUID serviceId;

    @BeforeEach
    void setUp() {
        mapper = new DiscountMapper();

        discountId = UUID.randomUUID();
        serviceId = UUID.randomUUID();

        Service service = new Service();
        service.setId(serviceId);

        discount = new Discount();
        discount.setDiscountId(discountId);
        discount.setPercentageOff(new BigDecimal("15.00"));
        discount.setDescription("Summer promotion");
        discount.setStartDate(LocalDate.of(2026, 6, 1));
        discount.setEndDate(LocalDate.of(2026, 6, 30));
        discount.setActive(true);
        discount.setServices(List.of(service));
    }

    @Test
    void toDiscountResponse_shouldMapAllDiscountFields() {
        DiscountResponseModel result = mapper.toDiscountResponse(discount);

        assertEquals(discountId, result.getDiscountId());
        assertEquals(new BigDecimal("15.00"), result.getPercentageOff());
        assertEquals("Summer promotion", result.getDescription());
        assertEquals(LocalDate.of(2026, 6, 1), result.getStartDate());
        assertEquals(LocalDate.of(2026, 6, 30), result.getEndDate());
        assertTrue(result.isActive());
        assertEquals(List.of(serviceId), result.getServiceIds());
    }

    @Test
    void toDiscountResponse_whenNoServices_shouldReturnEmptyServiceIds() {
        discount.setServices(List.of());

        DiscountResponseModel result = mapper.toDiscountResponse(discount);

        assertTrue(result.getServiceIds().isEmpty());
    }
}

