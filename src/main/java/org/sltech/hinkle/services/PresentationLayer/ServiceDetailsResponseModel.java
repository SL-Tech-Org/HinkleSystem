package org.sltech.hinkle.services.PresentationLayer;

import lombok.*;

import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ServiceDetailsResponseModel {
    private EnglishContent english;
    private EnglishContent englishOverrides;

    private UUID serviceId;
    private String name;
    private String summary;
    private String description;
    private List<String> inclusions;
    private Integer minDuration;
    private Integer maxDuration;
    private boolean active;
    private List<ServicePriceResponseModel> prices;
    private String imageUrl;

    public ServiceDetailsResponseModel(
            UUID serviceId,
            String name,
            String summary,
            String description,
            List<String> inclusions) {
        this(serviceId, name, summary, description, inclusions, null, null, true, List.of(), null);
    }

    public ServiceDetailsResponseModel(UUID serviceId, String name, String summary, String description, List<String> inclusions, Integer minDuration, Integer maxDuration, boolean active, List<ServicePriceResponseModel> prices, String imageUrl) {
        this.serviceId = serviceId;
        this.name = name;
        this.summary = summary;
        this.description = description;
        this.inclusions = inclusions;
        this.minDuration = minDuration;
        this.maxDuration = maxDuration;
        this.active = active;
        this.prices = prices;
        this.imageUrl = imageUrl;
    }
}
