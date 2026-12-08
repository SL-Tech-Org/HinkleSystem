package org.sltech.hinkle.services.PresentationLayer;

import lombok.*;

import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ServiceDetailsResponseModel {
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
}
