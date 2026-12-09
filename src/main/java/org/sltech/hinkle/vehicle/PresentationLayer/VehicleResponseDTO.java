package org.sltech.hinkle.vehicle.PresentationLayer;

import org.sltech.hinkle.services.DataAccessLayer.VehicleType;
import java.util.UUID;

public record VehicleResponseDTO(UUID vehicleId, String label, VehicleType vehicleType) {}
