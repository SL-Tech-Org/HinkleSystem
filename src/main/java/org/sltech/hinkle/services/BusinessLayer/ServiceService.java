package org.sltech.hinkle.services.BusinessLayer;

import org.sltech.hinkle.services.DataAccessLayer.Discount;
import org.sltech.hinkle.services.DataAccessLayer.DiscountRepository;
import org.sltech.hinkle.services.PresentationLayer.*;

import java.util.List;
import java.util.UUID;

public interface ServiceService {
    List<ServiceSummaryResponseModel> getAllActiveServices();

    ServiceDetailsResponseModel getServiceById(UUID serviceId);

    ServiceDetailsResponseModel createService(ServiceRequestModel request);

    ServiceDetailsResponseModel updateService(UUID serviceId, ServiceUpdateRequestModel request);

    void setServiceActive(UUID serviceId, boolean active);

    List<ServiceDetailsResponseModel> getAllServicesForOwner();

    String getServiceImage(UUID serviceId);


    List<DiscountResponseModel> getAllDiscounts();
    void setDiscountActive(UUID discountId, boolean active);
    DiscountResponseModel createDiscount(DiscountRequestModel requestModel);
    DiscountResponseModel getDiscountById(UUID discountId);
    DiscountResponseModel updateDiscount(UUID discountId, DiscountRequestModel requestModel);
//    void deleteDiscount(UUID discountId);

}
