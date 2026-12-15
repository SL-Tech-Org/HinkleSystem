package org.sltech.hinkle.services.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DiscountResponseModel {

    private UUID discountId;
    private BigDecimal percentageOff;
    private String description;
    private LocalDate startDate;
    private LocalDate endDate;
    private boolean active;
    private List<UUID> serviceIds;
}