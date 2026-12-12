package org.sltech.hinkle.services.PresentationLayer;

import lombok.*;

import org.sltech.hinkle.services.DataAccessLayer.*;

import java.math.BigDecimal;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ServicePriceResponseModel {
    private UUID servicePriceId;
    private VehicleType vehicleType;
    private MethodType methodType;
    private String pricingType;
    private BigDecimal amount;
    private String currency;
    private String englishPricingLabel;
    private String englishPricingOverride;
}
