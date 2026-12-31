package org.sltech.hinkle.appointment.BusinessLayer;

import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.DataAccessLayer.EmployeeRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacity;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacityRepository;
import org.sltech.hinkle.security.Role;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class EmployeeCapacityServiceImpl implements EmployeeCapacityService {

    private final EmployeeRepository employees;
    private final ServiceRepository services;
    private final EmployeeServiceCapacityRepository capacities;

    public EmployeeCapacityServiceImpl(
            EmployeeRepository employees,
            ServiceRepository services,
            EmployeeServiceCapacityRepository capacities
    ) {
        this.employees = employees;
        this.services = services;
        this.capacities = capacities;
    }

    @Override
    @Transactional
    public Employee saveEmployee(Employee employee) {
        Employee savedEmployee = employees.save(employee);

        List<EmployeeServiceCapacity> employeeCapacities = services.findAll()
                .stream()
                .map(service -> new EmployeeServiceCapacity(
                        savedEmployee.getFirebaseUid(),
                        service.getId(),
                        1
                ))
                .toList();

        capacities.saveAll(employeeCapacities);

        return savedEmployee;
    }

    @Override
    @Transactional
    public void createCapacitiesForService(UUID serviceId) {
        List<EmployeeServiceCapacity> employeeCapacities = employees.findAll()
                .stream()
                .filter(employee ->
                        employee.getRole() == Role.EMPLOYEE
                                || employee.getRole() == Role.OWNER)
                .map(employee -> new EmployeeServiceCapacity(
                        employee.getFirebaseUid(),
                        serviceId,
                        1
                ))
                .toList();

        capacities.saveAll(employeeCapacities);
    }
}