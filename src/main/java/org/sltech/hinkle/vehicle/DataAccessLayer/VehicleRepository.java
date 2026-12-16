package org.sltech.hinkle.vehicle.DataAccessLayer;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VehicleRepository extends JpaRepository<Vehicle, UUID> {
    List<Vehicle> findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(UUID customerId);
    Optional<Vehicle> findByVehicleIdAndCustomer_CustomerIdAndActiveTrue(UUID vehicleId, UUID customerId);
    Optional<Vehicle> findByVehicleIdAndActiveTrue(UUID vehicleId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Vehicle> findLockedByVehicleId(UUID vehicleId);
}
