package org.sltech.hinkle.vehicle.BusinessLayer;

import org.sltech.hinkle.vehicle.PresentationLayer.VehicleRequestDTO;
import org.sltech.hinkle.vehicle.PresentationLayer.VehicleResponseDTO;
import java.util.List;

public interface VehicleService {
    VehicleResponseDTO addVehicle(VehicleRequestDTO request);
    List<VehicleResponseDTO> getMyVehicles();
}
