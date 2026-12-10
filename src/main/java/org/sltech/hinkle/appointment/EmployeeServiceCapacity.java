package org.sltech.hinkle.appointment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.util.UUID;

@Entity
@Table(name = "employee_service_capacity", uniqueConstraints =
@UniqueConstraint(name = "uk_employee_service", columnNames = {"employee_id", "service_id"}))
public class EmployeeServiceCapacity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "employee_id", nullable = false)
    private String employeeId;

    @Column(name = "service_id", nullable = false)
    private UUID serviceId;

    @Column(nullable = false)
    private int capacity;

    @Column(nullable = false)
    private boolean active = true;

    protected EmployeeServiceCapacity() {}

    public String getEmployeeId() { return employeeId; }
    public UUID getServiceId() { return serviceId; }
    public int getCapacity() { return capacity; }
}
