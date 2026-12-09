package org.sltech.hinkle.vehicle.PresentationLayer;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record VehicleRequestDTO(
        @NotBlank(message = "Vehicle label is required.")
        @Size(max = 100, message = "Vehicle label must be at most 100 characters.")
        String label,
        @NotBlank(message = "Vehicle type is required.")
        @Pattern(regexp = "CAR|SUV|TRUCK|PICKUP_TRUCK", message = "Choose a valid vehicle type.")
        String vehicleType) {}
