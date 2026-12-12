package org.sltech.hinkle.services.PresentationLayer;

import lombok.*;

import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ServiceSummaryResponseModel {
    private EnglishContent english;
    private EnglishContent englishOverrides;

    private UUID serviceId;
    private String name;
    private String summary;
    private Integer minDuration;
    private Integer maxDuration;
    private String imageUrl;

    public ServiceSummaryResponseModel(UUID serviceId, String name, String summary) {
        this(serviceId, name, summary, null, null, null);
    }

    public ServiceSummaryResponseModel(UUID serviceId, String name, String summary, Integer minDuration, Integer maxDuration, String imageUrl) {
        this.serviceId = serviceId;
        this.name = name;
        this.summary = summary;
        this.minDuration = minDuration;
        this.maxDuration = maxDuration;
        this.imageUrl = imageUrl;
    }
}
