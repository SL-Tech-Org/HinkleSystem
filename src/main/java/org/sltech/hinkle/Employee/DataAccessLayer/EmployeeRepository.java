package org.sltech.hinkle.Employee.DataAccessLayer;

import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EmployeeRepository extends JpaRepository<Employee, UUID> {

    Optional<Employee> findEmployeeByFirebaseUid(String firebaseUid);
    List<Employee> findAll();
    Optional<Employee> findByEmployeeId(UUID employeeId);
}
