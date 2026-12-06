package org.sltech.hinkle.services.businesslayer;

import org.sltech.hinkle.services.dataaccesslayer.OfferedService;
import org.springframework.stereotype.Component;

@Component
public class ServiceSummaryMapper {

    public ServiceSummary toSummary(OfferedService service) {
        return new ServiceSummary(
                service.getId(),
                service.getName(),
                service.getDescription()
        );
    }
}