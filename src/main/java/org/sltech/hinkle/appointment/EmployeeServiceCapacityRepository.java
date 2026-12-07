package org.sltech.hinkle.appointment;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeServiceCapacityRepository extends JpaRepository<EmployeeServiceCapacity, Long> {
    List<EmployeeServiceCapacity> findAllByServiceIdAndActiveTrue(Long serviceId);
}
