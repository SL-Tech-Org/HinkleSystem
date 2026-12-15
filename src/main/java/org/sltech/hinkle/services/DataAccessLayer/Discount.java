package org.sltech.hinkle.services.DataAccessLayer;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Entity
@Table(name="discount")
public class Discount {

    @Id
    private UUID discountId;


    private BigDecimal percentageOff;

    @Length(min=3 , max=200)
    private String description;

    private LocalDate startDate;
    private LocalDate endDate;
    private boolean isActive;


    @ManyToMany
    @JoinTable(
            name = "discount_services",
            joinColumns = @JoinColumn(name = "discount_id"),
            inverseJoinColumns = @JoinColumn(name = "service_id")
    )
    private List<Service> services = new ArrayList<>();
}
