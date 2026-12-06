package org.sltech.hinkle.service.BusinessLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.services.BusinessLayer.ServiceServiceImpl;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.services.DataMapper.ServiceResponseMapper;
import org.sltech.hinkle.services.PresentationLayer.ServiceDetailsResponseModel;
import org.sltech.hinkle.services.PresentationLayer.ServiceSummaryResponseModel;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class ServiceServiceImplTest {
    @Mock
    private ServiceRepository repository;

    @Mock
    private ServiceResponseMapper mapper;

    @InjectMocks
    private ServiceServiceImpl serviceService;

    private UUID serviceId;
    private Service service;
    private ServiceSummaryResponseModel summary;
    private ServiceDetailsResponseModel details;

    @BeforeEach
    void setUp() {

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

        summary = new ServiceSummaryResponseModel(
                serviceId,
                service.getName(),
                service.getSummary()
        );

        details = new ServiceDetailsResponseModel(
                serviceId,
                service.getName(),
                service.getSummary(),
                service.getDescription(),
                service.getInclusions()
        );
    }

    @Test
    void getAllActiveServices_shouldReturnServiceSummaries() {

        when(repository.findByActiveTrueOrderByNameAscIdAsc())
                .thenReturn(List.of(service));

        when(mapper.toSummary(service))
                .thenReturn(summary);

        List<ServiceSummaryResponseModel> result =
                serviceService.getAllActiveServices();

        assertEquals(1, result.size());
        assertEquals(serviceId, result.getFirst().getServiceId());
        assertEquals("Exterior Wash", result.getFirst().getName());
        assertEquals("Exterior hand wash", result.getFirst().getSummary());

        verify(repository).findByActiveTrueOrderByNameAscIdAsc();
        verify(mapper).toSummary(service);
    }

    @Test
    void getAllActiveServices_whenNoServices_shouldReturnEmptyList() {

        when(repository.findByActiveTrueOrderByNameAscIdAsc())
                .thenReturn(List.of());

        List<ServiceSummaryResponseModel> result =
                serviceService.getAllActiveServices();

        assertTrue(result.isEmpty());

        verify(repository).findByActiveTrueOrderByNameAscIdAsc();
        verifyNoInteractions(mapper);
    }

    @Test
    void getServiceById_whenServiceExists_shouldReturnDetails() {

        when(repository.findByIdAndActiveTrue(serviceId))
                .thenReturn(Optional.of(service));

        when(mapper.toDetails(service))
                .thenReturn(details);

        ServiceDetailsResponseModel result =
                serviceService.getServiceById(serviceId);

        assertEquals(serviceId, result.getServiceId());
        assertEquals("Exterior Wash", result.getName());
        assertEquals("Complete exterior cleaning", result.getDescription());
        assertEquals(2, result.getInclusions().size());

        verify(repository).findByIdAndActiveTrue(serviceId);
        verify(mapper).toDetails(service);
    }

    @Test
    void getServiceById_whenServiceNotFound_shouldThrow404() {

        when(repository.findByIdAndActiveTrue(serviceId))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> serviceService.getServiceById(serviceId)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

        verify(repository).findByIdAndActiveTrue(serviceId);
        verifyNoInteractions(mapper);
    }
}
