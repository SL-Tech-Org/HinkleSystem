package org.sltech.hinkle.service.DataMapperLayer;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.*;
import org.sltech.hinkle.services.DataMapper.*;
import org.sltech.hinkle.services.PresentationLayer.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

class ServiceRequestMapperTest {
    @Test
    void mapsRequestAndResponseWithoutExposingEntityOrImageData() {
        var request =
                new ServiceRequestModel(
                        "  Rims  ",
                        " Short ",
                        " Description ",
                        30,
                        60,
                        List.of("  Rim cleaning  "),
                        List.of(
                                new ServicePriceRequestModel(
                                        VehicleType.CAR,
                                        MethodType.NOT_APPLICABLE,
                                        "  Per rim  ",
                                        new BigDecimal("4.00"),
                                        "CAD")),
                        "data:image/png;base64,fixture");
        Service service = new ServiceRequestMapper().toEntity(request);
        service.setId(UUID.randomUUID());
        service.getServicePrices().getFirst().setServicePriceId(UUID.randomUUID());
        assertEquals("Rims", service.getName());
        assertTrue(service.isActive());
        assertEquals(List.of("Rim cleaning"), service.getInclusions());
        assertSame(service, service.getServicePrices().getFirst().getService());
        var mapper = new ServiceResponseMapper();
        var details = mapper.toDetails(service);
        var summary = mapper.toSummary(service);
        assertEquals("Per rim", details.getPrices().getFirst().getPricingType());
        assertEquals(30, details.getMinDuration());
        assertEquals(60, summary.getMaxDuration());
        assertEquals("/api/services/" + service.getId() + "/image", summary.getImageUrl());
        service.setActive(false);
        assertNull(mapper.toDetails(service).getImageUrl());
    }
}
