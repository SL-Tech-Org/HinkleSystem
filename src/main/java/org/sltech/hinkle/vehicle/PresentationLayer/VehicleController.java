package org.sltech.hinkle.vehicle.PresentationLayer;

import jakarta.validation.Valid;
import org.sltech.hinkle.vehicle.BusinessLayer.VehicleService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/customers/me/vehicles")
public class VehicleController {
    private final VehicleService service;

    public VehicleController(VehicleService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public VehicleResponseDTO addVehicle(@Valid @RequestBody VehicleRequestDTO request) {
        return service.addVehicle(request);
    }

    @GetMapping
    public List<VehicleResponseDTO> getMyVehicles() {
        return service.getMyVehicles();
    }

    @PutMapping("/{vehicleId}")
    public VehicleResponseDTO updateVehicle(@PathVariable UUID vehicleId, @Valid @RequestBody VehicleRequestDTO request) {
        return service.updateVehicle(vehicleId, request);
    }

    @DeleteMapping("/{vehicleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeVehicle(@PathVariable UUID vehicleId) {
        service.removeVehicle(vehicleId);
    }
}
