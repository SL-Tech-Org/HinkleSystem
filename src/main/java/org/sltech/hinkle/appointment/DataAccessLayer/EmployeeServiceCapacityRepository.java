package org.sltech.hinkle.appointment.DataAccessLayer;

import java.util.List;
import java.util.UUID;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmployeeServiceCapacityRepository extends JpaRepository<EmployeeServiceCapacity, Long> {
    List<EmployeeServiceCapacity> findAllByServiceIdAndActiveTrue(UUID serviceId);
    List<EmployeeServiceCapacity> findAllByEmployeeIdInAndActiveTrue(List<String> employeeIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT capacity
            FROM EmployeeServiceCapacity capacity
            WHERE capacity.employeeId IN :employeeIds
              AND capacity.active = true
            ORDER BY capacity.employeeId, capacity.serviceId
            """)
    List<EmployeeServiceCapacity> lockActiveCapacityRowsForEmployees(
            @Param("employeeIds") List<String> employeeIds);

    List<EmployeeServiceCapacity> findAllByActiveTrue();
}
