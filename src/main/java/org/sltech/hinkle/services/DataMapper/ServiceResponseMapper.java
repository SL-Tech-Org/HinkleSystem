package org.sltech.hinkle.services.DataMapper;

import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.PresentationLayer.ServiceDetailsResponseModel;
import org.sltech.hinkle.services.PresentationLayer.ServiceSummaryResponseModel;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ServiceResponseMapper {

    public ServiceSummaryResponseModel toSummary(Service service) {

        return new ServiceSummaryResponseModel(
                service.getId(),
                service.getName(),
                service.getSummary()
        );
    }

    public ServiceDetailsResponseModel toDetails(Service service) {

        return new ServiceDetailsResponseModel(
                service.getId(),
                service.getName(),
                service.getSummary(),
                service.getDescription(),
                List.copyOf(service.getInclusions())
        );
    }
}