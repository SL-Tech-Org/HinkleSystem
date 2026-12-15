package org.sltech.hinkle.service.BusinessLayer;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.services.BusinessLayer.ServiceServiceImpl;
import org.sltech.hinkle.services.DataAccessLayer.*;
import org.sltech.hinkle.services.DataMapper.ServiceResponseMapper;
import org.sltech.hinkle.services.PresentationLayer.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@ExtendWith(MockitoExtension.class)
public class ServiceServiceImplTest {
    @Mock private ServiceRepository repository;

    @Mock private ServiceResponseMapper mapper;

    @Mock private org.sltech.hinkle.services.DataMapper.ServiceRequestMapper requestMapper;

    @Mock
    private org.sltech.hinkle.services.BusinessLayer.ServiceTranslation translation;

    @InjectMocks private ServiceServiceImpl serviceService;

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

        service.setInclusions(List.of("Wheel cleaning", "Window cleaning"));

        summary =
                new ServiceSummaryResponseModel(serviceId, service.getName(), service.getSummary());

        details =
                new ServiceDetailsResponseModel(
                        serviceId,
                        service.getName(),
                        service.getSummary(),
                        service.getDescription(),
                        service.getInclusions());
    }

    @Test
    void getAllActiveServices_shouldReturnServiceSummaries() {

        when(repository.findByActiveTrueOrderByNameAscIdAsc()).thenReturn(List.of(service));

        when(mapper.toSummary(service)).thenReturn(summary);

        List<ServiceSummaryResponseModel> result = serviceService.getAllActiveServices();

        assertEquals(1, result.size());
        assertEquals(serviceId, result.getFirst().getServiceId());
        assertEquals("Exterior Wash", result.getFirst().getName());
        assertEquals("Exterior hand wash", result.getFirst().getSummary());

        verify(repository).findByActiveTrueOrderByNameAscIdAsc();
        verify(mapper).toSummary(service);
    }

    @Test
    void getAllActiveServices_whenNoServices_shouldReturnEmptyList() {

        when(repository.findByActiveTrueOrderByNameAscIdAsc()).thenReturn(List.of());

        List<ServiceSummaryResponseModel> result = serviceService.getAllActiveServices();

        assertTrue(result.isEmpty());

        verify(repository).findByActiveTrueOrderByNameAscIdAsc();
        verifyNoInteractions(mapper);
    }

    @Test
    void getServiceById_whenServiceExists_shouldReturnDetails() {

        when(repository.findByIdAndActiveTrue(serviceId)).thenReturn(Optional.of(service));

        when(mapper.toDetails(service)).thenReturn(details);

        ServiceDetailsResponseModel result = serviceService.getServiceById(serviceId);

        assertEquals(serviceId, result.getServiceId());
        assertEquals("Exterior Wash", result.getName());
        assertEquals("Complete exterior cleaning", result.getDescription());
        assertEquals(2, result.getInclusions().size());

        verify(repository).findByIdAndActiveTrue(serviceId);
        verify(mapper).toDetails(service);
    }

    @Test
    void getServiceById_whenServiceNotFound_shouldThrow404() {

        when(repository.findByIdAndActiveTrue(serviceId)).thenReturn(Optional.empty());

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> serviceService.getServiceById(serviceId));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

        verify(repository).findByIdAndActiveTrue(serviceId);
        verifyNoInteractions(mapper);
    }

    @Test
    void createService_savesMappedEntityAndReturnsDetails() {
        var request = new org.sltech.hinkle.services.PresentationLayer.ServiceRequestModel();
        when(requestMapper.toEntity(request)).thenReturn(service);
        when(repository.saveAndFlush(service)).thenReturn(service);
        when(mapper.toDetails(service)).thenReturn(details);
        assertSame(details, serviceService.createService(request));
        verify(repository).saveAndFlush(service);
    }

    @Test
    void savesGeneratedEnglishAndManualOverridesWithTheCreatedService() {
        var request = new org.sltech.hinkle.services.PresentationLayer.ServiceRequestModel();
        var overrides = new org.sltech.hinkle.services.PresentationLayer.EnglishContent();
        overrides.setDescription("Owner English");
        var english = new org.sltech.hinkle.services.PresentationLayer.EnglishContent();
        english.setDescription("Owner English");
        request.setAutoTranslate(true);
        request.setEnglishOverrides(overrides);
        when(requestMapper.toEntity(request)).thenReturn(service);
        when(translation.generate(service, overrides)).thenReturn(english);
        when(repository.saveAndFlush(service)).thenReturn(service);
        when(mapper.toDetails(service)).thenReturn(details);
        serviceService.createService(request);
        assertSame(english, service.getEnglish());
        assertSame(overrides, service.getEnglishOverrides());
        verify(repository).saveAndFlush(service);
    }

    @Test
    void ownerManagementIncludesInactiveServices() {
        service.setActive(false);
        when(repository.findAllByOrderByNameAscIdAsc()).thenReturn(List.of(service));
        when(mapper.toDetails(service)).thenReturn(details);
        assertEquals(List.of(details), serviceService.getAllServicesForOwner());
    }

    @Test
    void getImageReturnsStoredImageForActiveService() {
        service.setImageDataUrl("data:image/png;base64,fixture");
        when(repository.findByIdAndActiveTrue(serviceId)).thenReturn(Optional.of(service));
        assertEquals(service.getImageDataUrl(), serviceService.getServiceImage(serviceId));
    }

    @Test
    void getImageReturns404WhenMissing() {
        when(repository.findByIdAndActiveTrue(serviceId)).thenReturn(Optional.of(service));
        assertEquals(
                HttpStatus.NOT_FOUND,
                assertThrows(
                                ResponseStatusException.class,
                                () -> serviceService.getServiceImage(serviceId))
                        .getStatusCode());
    }

    @Test
    void updateServiceReusesMatchingPriceAndReplacesStalePricingTranslation() {
        // updateService clears and repopulates the existing inclusion list.
        service.setInclusions(new ArrayList<>(service.getInclusions()));

        var existingPrice = new ServicePrice();
        existingPrice.setVehicleType(VehicleType.CAR);
        existingPrice.setMethodType(MethodType.BY_HAND);
        existingPrice.setPricingType("Par jante");
        existingPrice.setEnglishPricingLabel("Per rim");
        existingPrice.setEnglishPricingOverride("Per rim");
        service.addServicePrice(existingPrice);

        var request = new ServiceUpdateRequestModel();
        request.setSummary("  Exterior wash  ");
        request.setDescription("  Complete exterior cleaning  ");
        request.setInclusions(List.of("  Clean the windows  "));
        request.setAutoTranslate(true);
        request.setPrices(List.of(
                new ServicePriceRequestModel(
                        VehicleType.CAR, MethodType.BY_HAND,
                        "   ", null, new BigDecimal("25.00"), "CAD"),
                new ServicePriceRequestModel(
                        VehicleType.CAR, MethodType.BY_MACHINE,
                        "  Par véhicule  ", "Per vehicle", new BigDecimal("35.00"), "CAD")
        ));

        var generated = new EnglishContent();
        when(repository.findForUpdate(serviceId)).thenReturn(Optional.of(service));
        when(translation.generate(service, null)).thenReturn(generated);
        when(mapper.toDetails(service)).thenReturn(details);

        assertSame(details, serviceService.updateService(serviceId, request));

        assertEquals("Exterior wash", service.getSummary());
        assertEquals("Complete exterior cleaning", service.getDescription());
        assertEquals(List.of("Clean the windows"), service.getInclusions());
        assertEquals(2, service.getServicePrices().size());

        assertSame(existingPrice, service.getServicePrices().get(0));
        assertNull(existingPrice.getPricingType());
        assertNull(existingPrice.getEnglishPricingLabel());
        assertNull(existingPrice.getEnglishPricingOverride());
        assertEquals(new BigDecimal("25.00"), existingPrice.getAmount());

        var addedPrice = service.getServicePrices().get(1);
        assertEquals(MethodType.BY_MACHINE, addedPrice.getMethodType());
        assertEquals("Par véhicule", addedPrice.getPricingType());
        assertEquals("Per vehicle", addedPrice.getEnglishPricingOverride());
        assertSame(generated, service.getEnglish());

        verify(repository).flush();
    }

    @Test
    void updateServiceKeepsReplacesAndRemovesImage() {
        service.setInclusions(new ArrayList<>(service.getInclusions()));
        service.setImageDataUrl("old-image");
        var request = new ServiceUpdateRequestModel();
        request.setSummary("Exterior hand wash");
        request.setDescription("Complete exterior cleaning");
        request.setInclusions(List.of("Wheel cleaning"));
        request.setPrices(List.of());
        when(repository.findForUpdate(serviceId)).thenReturn(Optional.of(service));

        serviceService.updateService(serviceId, request);
        assertEquals("old-image", service.getImageDataUrl());

        request.setImageDataUrl("new-image");
        serviceService.updateService(serviceId, request);
        assertEquals("new-image", service.getImageDataUrl());

        request.setImageDataUrl(null);
        request.setRemoveImage(true);
        serviceService.updateService(serviceId, request);
        assertNull(service.getImageDataUrl());
    }
}
