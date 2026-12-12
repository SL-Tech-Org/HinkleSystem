package org.sltech.hinkle.services.DataAccessLayer;

import jakarta.persistence.*;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(
        name = "service_price",
        uniqueConstraints =
                @UniqueConstraint(
                        name = "uk_service_price",
                        columnNames = {"service_id", "vehicle_type", "method_type"}))
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class ServicePrice {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "service_price_id")
    private UUID servicePriceId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "service_id", nullable = false)
    private Service service;

    @Enumerated(EnumType.STRING)
    @Column(name = "vehicle_type", length = 20, nullable = false)
    private VehicleType vehicleType;

    @Enumerated(EnumType.STRING)
    @Column(name = "method_type", length = 20, nullable = false)
    private MethodType methodType;

    @Column(name = "pricing_type", length = 100)
    private String pricingType;

    @Column(name = "english_pricing_label", columnDefinition = "TEXT")
    private String englishPricingLabel;

    @Column(name = "english_pricing_override", length = 100)
    private String englishPricingOverride;

    public boolean hasCustomPricingLabel() {
        return pricingType != null && !pricingType.isBlank()
                && !java.util.Set.of("FIXED", "PER_UNIT", "STARTING_AT").contains(pricingType);
    }

    @Column(precision = 10, scale = 2, nullable = false)
    private BigDecimal amount;

    @Column(length = 3, nullable = false)
    private String currency = "CAD";
}
