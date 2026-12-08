package org.sltech.hinkle.services.BusinessLayer;

import org.sltech.hinkle.services.PresentationLayer.*;

import java.util.List;
import java.util.UUID;

public interface ServiceService {
    List<ServiceSummaryResponseModel> getAllActiveServices();

    ServiceDetailsResponseModel getServiceById(UUID serviceId);

    ServiceDetailsResponseModel createService(ServiceRequestModel request);

    List<ServiceDetailsResponseModel> getAllServicesForOwner();

    String getServiceImage(UUID serviceId);
}
