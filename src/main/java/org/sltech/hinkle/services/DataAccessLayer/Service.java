package org.sltech.hinkle.services.DataAccessLayer;

import jakarta.persistence.*;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "offered_services")
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class Service {
    public static final int MIN_DURATION_MINUTES = 15;

    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    @Column(name = "english_content")
    private org.sltech.hinkle.services.PresentationLayer.EnglishContent english;

    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    @Column(name = "english_overrides")
    private org.sltech.hinkle.services.PresentationLayer.EnglishContent englishOverrides;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "service_id")
    private UUID id;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(nullable = false, length = 255)
    private String summary;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "min_duration")
    private Integer minDuration;

    @Column(name = "max_duration")
    private Integer maxDuration;

    @Column(name = "image_data_url", columnDefinition = "TEXT")
    private String imageDataUrl;

    @ElementCollection
    @CollectionTable(name = "service_inclusions", joinColumns = @JoinColumn(name = "service_id"))
    @OrderColumn(name = "inclusion_order")
    @Column(name = "inclusion", nullable = false, length = 255)
    private List<String> inclusions = new ArrayList<>();

    @OneToMany(mappedBy = "service", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ServicePrice> servicePrices = new ArrayList<>();

    // Older catalog rows can still contain durations below the current minimum.
    public Integer getMinDuration() {
        return minDuration == null ? null : Math.max(MIN_DURATION_MINUTES, minDuration);
    }

    public Integer getMaxDuration() {
        return maxDuration == null ? null : Math.max(MIN_DURATION_MINUTES, maxDuration);
    }

    public void addServicePrice(ServicePrice price) {
        servicePrices.add(price);
        price.setService(this);
    }

    public void removeServicePrice(ServicePrice price) {
        if (servicePrices.remove(price)) price.setService(null);
    }

    @ManyToMany(mappedBy = "services")
    private List<Discount> discounts = new ArrayList<>();

}
