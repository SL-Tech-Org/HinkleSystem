package org.sltech.hinkle.services.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DiscountResponseModel {

    private BigDecimal percentageOff;

    @Length(min=5 , max=200)
    private String description;

    private LocalDate startDate;
    private LocalDate endDate;
    private boolean isActive;
    private List<UUID> serviceId;

    public void setServiceIds(List<UUID> list) {
    }
}
