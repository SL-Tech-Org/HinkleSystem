package org.sltech.hinkle.service.DataMapperLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataMapper.ServiceResponseMapper;
import org.sltech.hinkle.services.PresentationLayer.ServiceDetailsResponseModel;
import org.sltech.hinkle.services.PresentationLayer.ServiceSummaryResponseModel;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

public class ServiceResponseMapperTest {

    private ServiceResponseMapper mapper;
    private Service service;
    private UUID serviceId;

    @BeforeEach
    void setUp() {

        mapper = new ServiceResponseMapper();

        serviceId = UUID.randomUUID();

        service = new Service();
        service.setId(serviceId);
        service.setName("Exterior Wash");
        service.setSummary("Exterior hand wash");
        service.setDescription("Complete exterior cleaning");
        service.setActive(true);

        service.setInclusions(List.of(
                "Wheel cleaning",
                "Window cleaning"
        ));
    }

    @Test
    void toSummary_shouldMapAllSummaryFields() {

        ServiceSummaryResponseModel result =
                mapper.toSummary(service);

        assertNotNull(result);
        assertEquals(serviceId, result.getServiceId());
        assertEquals(service.getName(), result.getName());
        assertEquals(service.getSummary(), result.getSummary());
    }

    @Test
    void toDetails_shouldMapAllDetailsFields() {

        ServiceDetailsResponseModel result =
                mapper.toDetails(service);

        assertNotNull(result);
        assertEquals(serviceId, result.getServiceId());
        assertEquals(service.getName(), result.getName());
        assertEquals(service.getSummary(), result.getSummary());
        assertEquals(service.getDescription(), result.getDescription());
        assertEquals(service.getInclusions(), result.getInclusions());
    }

    @Test
    void toDetails_whenInclusionsAreEmpty_shouldReturnEmptyList() {

        service.setInclusions(List.of());

        ServiceDetailsResponseModel result =
                mapper.toDetails(service);

        assertNotNull(result.getInclusions());
        assertTrue(result.getInclusions().isEmpty());
    }
}
