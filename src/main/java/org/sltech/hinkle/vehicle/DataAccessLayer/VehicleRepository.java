package org.sltech.hinkle.vehicle.DataAccessLayer;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VehicleRepository extends JpaRepository<Vehicle, UUID> {
    List<Vehicle> findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(UUID customerId);
    Optional<Vehicle> findByVehicleIdAndCustomer_CustomerIdAndActiveTrue(UUID vehicleId, UUID customerId);
    Optional<Vehicle> findByVehicleIdAndActiveTrue(UUID vehicleId);
}
