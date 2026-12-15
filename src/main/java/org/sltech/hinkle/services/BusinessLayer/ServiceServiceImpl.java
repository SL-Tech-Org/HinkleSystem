package org.sltech.hinkle.services.BusinessLayer;

import lombok.RequiredArgsConstructor;

import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServicePrice;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.services.DataMapper.ServiceRequestMapper;
import org.sltech.hinkle.services.DataMapper.ServiceResponseMapper;
import org.sltech.hinkle.services.PresentationLayer.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ServiceServiceImpl implements ServiceService {
    private final ServiceRepository repository;
    private final ServiceResponseMapper mapper;
    private final ServiceRequestMapper requestMapper;
    private final ServiceTranslation translation;

    @Override
    public List<ServiceSummaryResponseModel> getAllActiveServices() {
        return repository.findByActiveTrueOrderByNameAscIdAsc().stream()
                .map(mapper::toSummary)
                .toList();
    }

    @Override
    public ServiceDetailsResponseModel getServiceById(UUID serviceId) {
        return repository
                .findByIdAndActiveTrue(serviceId)
                .map(mapper::toDetails)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Service not found or unavailable."));
    }

    @Override
    @Transactional
    public ServiceDetailsResponseModel createService(ServiceRequestModel request) {
        Service service = requestMapper.toEntity(request);
        if (request.isAutoTranslate()) {
            service.setEnglish(translation.generate(service, request.getEnglishOverrides()));
            service.setEnglishOverrides(request.getEnglishOverrides());
        }
        return mapper.toDetails(repository.saveAndFlush(service));
    }

    @Override
    @Transactional
    public ServiceDetailsResponseModel updateService(
            UUID serviceId, ServiceUpdateRequestModel request) {
        Service service = getServiceForUpdate(serviceId);
        if (request.isRemoveImage()) {
            service.setImageDataUrl(null);
        } else if (request.getImageDataUrl() != null) {
            service.setImageDataUrl(request.getImageDataUrl());
        }
        service.setSummary(request.getSummary().strip());
        service.setDescription(request.getDescription().strip());
        service.setMinDuration(request.getMinDuration());
        service.setMaxDuration(request.getMaxDuration());
        service.getInclusions().clear();
        request.getInclusions().forEach(item -> service.getInclusions().add(item.strip()));

        for (ServicePrice existing : List.copyOf(service.getServicePrices())) {
            if (request.getPrices().stream().noneMatch(item -> matchesPrice(existing, item))) {
                service.removeServicePrice(existing);
            }
        }
        for (ServicePriceRequestModel item : request.getPrices()) {
            ServicePrice price = service.getServicePrices().stream()
                    .filter(existing -> matchesPrice(existing, item))
                    .findFirst()
                    .orElseGet(() -> {
                        ServicePrice added = new ServicePrice();
                        added.setVehicleType(item.getVehicleType());
                        added.setMethodType(item.getMethodType());
                        service.addServicePrice(added);
                        return added;
                    });
            String pricingType = item.getPricingType();
            String previousLabel = price.getPricingType();
            price.setPricingType(
                    pricingType == null || pricingType.isBlank() ? null : pricingType.strip());
            if (!java.util.Objects.equals(previousLabel, price.getPricingType())) {
                price.setEnglishPricingLabel(null);
                price.setEnglishPricingOverride(null);
            }
            if (price.hasCustomPricingLabel() && request.isAutoTranslate()) {
                price.setEnglishPricingOverride(item.getEnglishPricingOverride());
            }
            price.setAmount(item.getAmount());
            price.setCurrency(item.getCurrency());
        }
        if (request.isAutoTranslate()) {
            service.setEnglish(translation.generate(service, request.getEnglishOverrides()));
            service.setEnglishOverrides(request.getEnglishOverrides());
        }
        repository.flush();
        return mapper.toDetails(service);
    }

    @Override
    @Transactional
    public void setServiceActive(UUID serviceId, boolean active) {
        getServiceForUpdate(serviceId).setActive(active);
    }

    private Service getServiceForUpdate(UUID serviceId) {
        return repository.findForUpdate(serviceId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service not found."));
    }

    private boolean matchesPrice(ServicePrice existing, ServicePriceRequestModel requested) {
        return existing.getVehicleType() == requested.getVehicleType()
                && existing.getMethodType() == requested.getMethodType();
    }

    @Override
    public List<ServiceDetailsResponseModel> getAllServicesForOwner() {
        return repository.findAllByOrderByNameAscIdAsc().stream().map(mapper::toDetails).toList();
    }

    @Override
    public String getServiceImage(UUID serviceId) {
        return repository
                .findByIdAndActiveTrue(serviceId)
                .map(Service::getImageDataUrl)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Service image not found"));
    }
}
