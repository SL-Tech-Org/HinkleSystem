package org.sltech.hinkle.services.BusinessLayer;

import lombok.RequiredArgsConstructor;

import org.sltech.hinkle.services.DataAccessLayer.Service;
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
        return mapper.toDetails(repository.saveAndFlush(requestMapper.toEntity(request)));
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
