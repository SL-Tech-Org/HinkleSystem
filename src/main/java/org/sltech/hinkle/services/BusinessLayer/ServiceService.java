package org.sltech.hinkle.services.BusinessLayer;

import org.sltech.hinkle.services.PresentationLayer.ServiceDetailsResponseModel;
import org.sltech.hinkle.services.PresentationLayer.ServiceSummaryResponseModel;

import java.util.List;
import java.util.UUID;

public interface ServiceService {

    List<ServiceSummaryResponseModel> getAllActiveServices();

    ServiceDetailsResponseModel getServiceById(UUID serviceId);
}
