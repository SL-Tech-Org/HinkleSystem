package org.sltech.hinkle.services.PresentationLayer;

import java.util.List;
import java.util.UUID;

import org.sltech.hinkle.services.BusinessLayer.ServiceService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/services")
public class ServiceController {

    private final ServiceService offeredServiceService;

    public ServiceController(ServiceService offeredServiceService) {
        this.offeredServiceService = offeredServiceService;
    }

    @GetMapping
    public List<ServiceSummaryResponseModel> getAllActiveServices() {

        return offeredServiceService.getAllActiveServices();
    }

    @GetMapping("/{serviceId}")
    public ServiceDetailsResponseModel getServiceById(@PathVariable UUID serviceId) {

        return offeredServiceService.getServiceById(serviceId);
    }
}
