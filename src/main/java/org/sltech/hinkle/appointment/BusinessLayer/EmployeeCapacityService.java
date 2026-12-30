package org.sltech.hinkle.appointment.BusinessLayer;

import org.sltech.hinkle.Employee.DataAccessLayer.Employee;

import java.util.UUID;

public interface EmployeeCapacityService {

    Employee saveEmployee(Employee employee);
    void createCapacitiesForService(UUID serviceId);
}
