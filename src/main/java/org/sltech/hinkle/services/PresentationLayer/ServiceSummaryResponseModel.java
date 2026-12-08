package org.sltech.hinkle.services.PresentationLayer;

import lombok.*;

import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ServiceSummaryResponseModel {
    private UUID serviceId;
    private String name;
    private String summary;
    private Integer minDuration;
    private Integer maxDuration;
    private String imageUrl;

    public ServiceSummaryResponseModel(UUID serviceId, String name, String summary) {
        this(serviceId, name, summary, null, null, null);
    }
}
