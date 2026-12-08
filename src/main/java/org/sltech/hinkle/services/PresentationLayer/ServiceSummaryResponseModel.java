package org.sltech.hinkle.services.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ServiceSummaryResponseModel {

    private UUID serviceId;
    private String name;
    private String summary;
}
