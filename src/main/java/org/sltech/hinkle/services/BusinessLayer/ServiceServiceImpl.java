package org.sltech.hinkle.services.BusinessLayer;

import lombok.RequiredArgsConstructor;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.services.DataMapper.ServiceResponseMapper;
import org.sltech.hinkle.services.PresentationLayer.ServiceDetailsResponseModel;
import org.sltech.hinkle.services.PresentationLayer.ServiceSummaryResponseModel;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true) //Keeps the persistence context available during the operation
public class ServiceServiceImpl implements ServiceService {

    private final ServiceRepository repository;
    private final ServiceResponseMapper mapper;

    @Override
    public List<ServiceSummaryResponseModel> getAllActiveServices() {

        return repository.findByActiveTrueOrderByNameAscIdAsc()
                .stream()
                .map(mapper::toSummary)
                .toList();
    }

    @Override
    public ServiceDetailsResponseModel getServiceById(UUID serviceId) {

        return repository.findByIdAndActiveTrue(serviceId)
                .map(mapper::toDetails)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Service not found or unavailable."
                ));
    }

}
