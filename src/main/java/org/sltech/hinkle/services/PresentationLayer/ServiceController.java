package org.sltech.hinkle.services.PresentationLayer;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.sltech.hinkle.services.BusinessLayer.ServiceService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/services")
@RequiredArgsConstructor
public class ServiceController {
    private final ServiceService serviceService;

    @GetMapping
    public List<ServiceSummaryResponseModel> getAllActiveServices() {
        return serviceService.getAllActiveServices();
    }

    @GetMapping("/{serviceId}")
    public ServiceDetailsResponseModel getServiceById(@PathVariable("serviceId") UUID serviceId) {
        return serviceService.getServiceById(serviceId);
    }

    @GetMapping("/manage")
    public List<ServiceDetailsResponseModel> getAllServicesForOwner() {
        return serviceService.getAllServicesForOwner();
    }

    @PostMapping
    public ResponseEntity<ServiceDetailsResponseModel> createService(
            @Valid @RequestBody ServiceRequestModel request) {
        var result = serviceService.createService(request);
        return ResponseEntity.created(URI.create("/api/services/" + result.getServiceId()))
                .body(result);
    }

    @GetMapping("/{serviceId}/image")
    public ResponseEntity<byte[]> getServiceImage(@PathVariable("serviceId") UUID serviceId) {
        String data = serviceService.getServiceImage(serviceId);
        MediaType type =
                data.startsWith("data:image/png;base64,")
                        ? MediaType.IMAGE_PNG
                        : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok()
                .contentType(type)
                .header("X-Content-Type-Options", "nosniff")
                .body(Base64.getDecoder().decode(data.substring(data.indexOf(',') + 1)));
    }
}
