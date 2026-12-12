package org.sltech.hinkle.services.DataMapper;

import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServicePrice;
import org.sltech.hinkle.services.PresentationLayer.ServiceRequestModel;
import org.springframework.stereotype.Component;

@Component
public class ServiceRequestMapper {
    public Service toEntity(ServiceRequestModel request) {
        Service service = new Service();
        service.setName(request.getName().strip());
        service.setSummary(request.getSummary().strip());
        service.setDescription(request.getDescription().strip());
        service.setMinDuration(request.getMinDuration());
        service.setMaxDuration(request.getMaxDuration());
        service.setImageDataUrl(request.getImageDataUrl());
        request.getInclusions().forEach(item -> service.getInclusions().add(item.strip()));
        request.getPrices()
                .forEach(
                        item -> {
                            ServicePrice price = new ServicePrice();
                            price.setVehicleType(item.getVehicleType());
                            price.setMethodType(item.getMethodType());
                            price.setPricingType(
                                    item.getPricingType() == null || item.getPricingType().isBlank()
                                            ? null
                                            : item.getPricingType().strip());
                            if (price.hasCustomPricingLabel()) {
                                price.setEnglishPricingOverride(item.getEnglishPricingOverride());
                            }
                            price.setAmount(item.getAmount());
                            price.setCurrency(item.getCurrency());
                            service.addServicePrice(price);
                        });
        return service;
    }
}
