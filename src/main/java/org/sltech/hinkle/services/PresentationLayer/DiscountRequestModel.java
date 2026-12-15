package org.sltech.hinkle.services.PresentationLayer;

import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;
import org.sltech.hinkle.services.DataAccessLayer.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DiscountRequestModel {

    private BigDecimal percentageOff;

    @Length(min=5 , max=200)
    private String description;

    private LocalDate startDate;
    private LocalDate endDate;

    private List<UUID> serviceIds;
}
