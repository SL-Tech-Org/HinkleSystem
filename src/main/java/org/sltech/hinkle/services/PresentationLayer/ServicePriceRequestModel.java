package org.sltech.hinkle.services.PresentationLayer;

import jakarta.validation.constraints.*;

import lombok.*;

import org.sltech.hinkle.services.DataAccessLayer.MethodType;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ServicePriceRequestModel {
    @NotNull(message = "Vehicle type is required")
    private VehicleType vehicleType;

    @NotNull(message = "Cleaning method is required")
    private MethodType methodType;

    @Size(max = 100, message = "Pricing label must be at most 100 characters")
    private String pricingType;

    @NotNull(message = "Price is required")
    @PositiveOrZero(message = "Price cannot be negative")
    @Digits(
            integer = 8,
            fraction = 2,
            message = "Price must have at most 8 whole digits and 2 decimal places")
    private BigDecimal amount;

    @NotBlank
    @Pattern(regexp = "CAD", message = "Currency must be CAD")
    private String currency = "CAD";
}
