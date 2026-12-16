package org.sltech.hinkle.services.DataMapper;

import org.sltech.hinkle.services.DataAccessLayer.Discount;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.PresentationLayer.DiscountResponseModel;
import org.springframework.stereotype.Component;

@Component
public class DiscountMapper {

    public DiscountResponseModel toDiscountResponse(Discount discount) {
        DiscountResponseModel response = new DiscountResponseModel();

        response.setDiscountId(discount.getDiscountId());
        response.setPercentageOff(discount.getPercentageOff());
        response.setDescription(discount.getDescription());
        response.setStartDate(discount.getStartDate());
        response.setEndDate(discount.getEndDate());
        response.setActive(discount.isActive());

        response.setServiceIds(
                discount.getServices().stream()
                        .map(Service::getId)
                        .toList()
        );

        return response;
    }
}
