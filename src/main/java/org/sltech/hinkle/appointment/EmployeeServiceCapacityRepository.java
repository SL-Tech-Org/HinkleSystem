package org.sltech.hinkle.appointment;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeServiceCapacityRepository extends JpaRepository<EmployeeServiceCapacity, Long> {
    List<EmployeeServiceCapacity> findAllByServiceIdAndActiveTrue(UUID serviceId);
}
