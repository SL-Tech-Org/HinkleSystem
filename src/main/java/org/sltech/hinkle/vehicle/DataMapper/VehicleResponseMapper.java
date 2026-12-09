package org.sltech.hinkle.vehicle.DataMapper;

import org.sltech.hinkle.vehicle.DataAccessLayer.Vehicle;
import org.sltech.hinkle.vehicle.PresentationLayer.VehicleResponseDTO;
import org.springframework.stereotype.Component;

@Component
public class VehicleResponseMapper {
    public VehicleResponseDTO toResponse(Vehicle vehicle) {
        return new VehicleResponseDTO(vehicle.getVehicleId(), vehicle.getLabel(), vehicle.getVehicleType());
    }
}
