package org.sltech.hinkle.services.presentationlayer;

import java.util.List;
import org.sltech.hinkle.services.businesslayer.OfferedServiceService;
import org.sltech.hinkle.services.businesslayer.ServiceSummary;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/services")
public class ServiceController {

    private final OfferedServiceService offeredServiceService;

    public ServiceController(OfferedServiceService offeredServiceService) {

        this.offeredServiceService = offeredServiceService;
    }

    @GetMapping
    public List<ServiceSummary> listActiveServices() {
        return offeredServiceService.listActiveServices();
    }
}