package org.sltech.hinkle.services.BusinessLayer;

import lombok.RequiredArgsConstructor;

import org.sltech.hinkle.services.DataAccessLayer.*;
import org.sltech.hinkle.services.DataMapper.DiscountMapper;
import org.sltech.hinkle.services.DataMapper.ServiceRequestMapper;
import org.sltech.hinkle.services.DataMapper.ServiceResponseMapper;
import org.sltech.hinkle.services.PresentationLayer.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.sltech.hinkle.appointment.BusinessLayer.EmployeeCapacityService;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ServiceServiceImpl implements ServiceService {

    private final ServiceRepository repository;
    private final DiscountRepository discountRepository;
    private final DiscountMapper discountMapper;
    private final ServiceResponseMapper mapper;
    private final ServiceRequestMapper requestMapper;
    private final ServiceTranslation translation;
    private final EmployeeCapacityService capacityService;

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

        Service savedService = repository.saveAndFlush(service);
        capacityService.createCapacitiesForService(savedService.getId());

        return mapper.toDetails(savedService);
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


//    @Override
//    public List<DiscountResponseModel> getAllDiscounts() {
//        return discountRepository.findAll().stream()
//                .map(discountMapper::toDiscountResponse)
//                .toList();
//    }
@Override
@Transactional
public List<DiscountResponseModel> getAllDiscounts() {
    List<Discount> discounts = discountRepository.findAll();

    LocalDate today = LocalDate.now(ZoneId.of("America/Toronto"));

    discounts.stream()
            .filter(Discount::isActive)
            .filter(discount -> discount.getEndDate() != null)
            .filter(discount -> discount.getEndDate().isBefore(today))
            .forEach(discount -> discount.setActive(false));

    return discounts.stream()
            .map(discountMapper::toDiscountResponse)
            .toList();
}

    @Override
    public DiscountResponseModel getDiscountById(UUID discountId) {
        Discount discount = discountRepository.findById(discountId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Discount not found."));

        return discountMapper.toDiscountResponse(discount);
    }

    @Override
    @Transactional
    public DiscountResponseModel createDiscount(DiscountRequestModel requestModel) {
        List<Service> services =
                getServicesForDiscount(requestModel.getServiceIds(), null);

        Discount discount = new Discount();
        discount.setDiscountId(UUID.randomUUID());
        discount.setPercentageOff(requestModel.getPercentageOff());
        discount.setDescription(requestModel.getDescription().strip());
        discount.setStartDate(requestModel.getStartDate());
        discount.setEndDate(requestModel.getEndDate());
        discount.setActive(false);
        discount.setServices(services);

        services.forEach(service -> service.getDiscounts().add(discount));

        Discount savedDiscount = discountRepository.saveAndFlush(discount);

        return discountMapper.toDiscountResponse(savedDiscount);
    }

    @Override
    @Transactional
    public DiscountResponseModel updateDiscount(
            UUID discountId, DiscountRequestModel requestModel) {

        Discount discount = discountRepository.findById(discountId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Discount not found."));

        List<Service> services =
                getServicesForDiscount(requestModel.getServiceIds(), discount);

        discount.getServices().forEach(
                service -> service.getDiscounts().remove(discount));

        discount.getServices().clear();
        discount.getServices().addAll(services);

        services.forEach(service -> service.getDiscounts().add(discount));

        discount.setPercentageOff(requestModel.getPercentageOff());
        discount.setDescription(requestModel.getDescription().strip());
        discount.setStartDate(requestModel.getStartDate());
        discount.setEndDate(requestModel.getEndDate());

        discountRepository.flush();

        return discountMapper.toDiscountResponse(discount);
    }

    @Override
    @Transactional
    public void deleteDiscount(UUID discountId) {
        Discount discount = discountRepository.findById(discountId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Discount not found."));

        discount.getServices().forEach(
                service -> service.getDiscounts().remove(discount));

        discount.getServices().clear();

        discountRepository.delete(discount);
    }

    @Override
    @Transactional
    public void setDiscountActive(UUID discountId, boolean active) {
        Discount discount = discountRepository.findById(discountId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Discount not found."));

        if (active && !discount.getServices().isEmpty()) {
            List<UUID> serviceIds = discount.getServices().stream()
                    .map(Service::getId)
                    .toList();

            List<Service> services = lockServices(serviceIds);
            validateNoActiveDiscount(services, discount);
        }

        if (active && discount.getEndDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Expired discounts cannot be activated. Update the end date first."
            );
        }


        discount.setActive(active);
    }

    private List<Service> getServicesForDiscount(
            List<UUID> serviceIds, Discount currentDiscount) {

        if (serviceIds == null || serviceIds.isEmpty()) {
            return List.of();
        }

        List<Service> services = lockServices(serviceIds);

        if (currentDiscount != null && currentDiscount.isActive()) {
            validateNoActiveDiscount(services, currentDiscount);
        }

        return services;
    }

    private List<Service> lockServices(List<UUID> serviceIds) {
        List<UUID> uniqueIds = serviceIds.stream()
                .distinct()
                .sorted()
                .toList();

        return uniqueIds.stream()
                .map(id -> repository.findForUpdate(id)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "One or more services were not found.")))
                .toList();
    }

    private void validateNoActiveDiscount(
            List<Service> services, Discount currentDiscount) {

        boolean conflict = services.stream()
                .flatMap(service -> service.getDiscounts().stream())
                .anyMatch(discount ->
                        discount.isActive()
                                && (currentDiscount == null
                                || !discount.getDiscountId().equals(
                                currentDiscount.getDiscountId())));

        if (conflict) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A service can only have one active discount.");
        }
    }





}
