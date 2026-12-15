package org.sltech.hinkle.services.DataMapper;

import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServicePrice;
import org.sltech.hinkle.services.PresentationLayer.*;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;

@Component
public class ServiceResponseMapper {
    public ServiceSummaryResponseModel toSummary(Service service) {
        var response = new ServiceSummaryResponseModel(
                service.getId(),
                service.getName(),
                service.getSummary(),
                service.getMinDuration(),
                service.getMaxDuration(),
                imageUrl(service));
        response.setEnglish(service.getEnglish());
        response.setEnglishOverrides(service.getEnglishOverrides());
        return response;
    }

    public ServiceDetailsResponseModel toDetails(Service service) {
        var prices =
                service.getServicePrices().stream()
                        .sorted(
                                Comparator.comparing(ServicePrice::getVehicleType)
                                        .thenComparing(ServicePrice::getMethodType))
                        .map(
                                p ->
                                        new ServicePriceResponseModel(
                                                p.getServicePriceId(),
                                                p.getVehicleType(),
                                                p.getMethodType(),
                                                p.getPricingType(),
                                                p.getAmount(),
                                                p.getCurrency(),
                                                p.getEnglishPricingLabel(),
                                                p.getEnglishPricingOverride()))
                        .toList();
        var response = new ServiceDetailsResponseModel(
                service.getId(),
                service.getName(),
                service.getSummary(),
                service.getDescription(),
                List.copyOf(service.getInclusions()),
                service.getMinDuration(),
                service.getMaxDuration(),
                service.isActive(),
                prices,
                imageUrl(service));
        response.setEnglish(service.getEnglish());
        response.setEnglishOverrides(service.getEnglishOverrides());
        return response;
    }

    private String imageUrl(Service service) {
        return service.isActive() && service.getImageDataUrl() != null
                ? "/api/services/" + service.getId() + "/image?v=" + Integer.toHexString(service.getImageDataUrl().hashCode())
                : null;
    }
}
