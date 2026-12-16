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

    @PutMapping("/{serviceId}")
    public ServiceDetailsResponseModel updateService(
            @PathVariable("serviceId") UUID serviceId,
            @Valid @RequestBody ServiceUpdateRequestModel request) {
        return serviceService.updateService(serviceId, request);
    }

    @PatchMapping("/{serviceId}/deactivate")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivateService(@PathVariable("serviceId") UUID serviceId) {
        serviceService.setServiceActive(serviceId, false);
    }

    @PatchMapping("/{serviceId}/activate")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void activateService(@PathVariable("serviceId") UUID serviceId) {
        serviceService.setServiceActive(serviceId, true);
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
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(Base64.getDecoder().decode(data.substring(data.indexOf(',') + 1)));
    }

    @GetMapping("/discounts")
    public ResponseEntity<List<DiscountResponseModel>> getAllDiscounts() {
        return ResponseEntity.ok(serviceService.getAllDiscounts());
    }

    @GetMapping("/discounts/{discountId}")
    public ResponseEntity<DiscountResponseModel> getDiscountById(
            @PathVariable UUID discountId) {
        return ResponseEntity.ok(serviceService.getDiscountById(discountId));
    }

    @PostMapping("/discounts")
    public ResponseEntity<DiscountResponseModel> createDiscount(
            @Valid @RequestBody DiscountRequestModel requestModel) {
        DiscountResponseModel response = serviceService.createDiscount(requestModel);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/discounts/{discountId}")
    public ResponseEntity<DiscountResponseModel> updateDiscount(
            @PathVariable UUID discountId,
            @Valid @RequestBody DiscountRequestModel requestModel) {
        return ResponseEntity.ok(
                serviceService.updateDiscount(discountId, requestModel));
    }

    @PatchMapping("/discounts/{discountId}/active")
    public ResponseEntity<Void> setDiscountActive(
            @PathVariable UUID discountId,
            @RequestParam boolean active) {
        serviceService.setDiscountActive(discountId, active);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/discounts/{discountId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDiscount(@PathVariable UUID discountId) {
        serviceService.deleteDiscount(discountId);
    }

}
