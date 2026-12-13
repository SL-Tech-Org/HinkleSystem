package org.sltech.hinkle.vehicle.BusinessLayer;

import org.sltech.hinkle.vehicle.PresentationLayer.VehicleRequestDTO;
import org.sltech.hinkle.vehicle.PresentationLayer.VehicleResponseDTO;
import java.util.List;
import java.util.UUID;

public interface VehicleService {
    VehicleResponseDTO addVehicle(VehicleRequestDTO request);
    List<VehicleResponseDTO> getMyVehicles();
    VehicleResponseDTO updateVehicle(UUID vehicleId, VehicleRequestDTO request);
    void removeVehicle(UUID vehicleId);
}
