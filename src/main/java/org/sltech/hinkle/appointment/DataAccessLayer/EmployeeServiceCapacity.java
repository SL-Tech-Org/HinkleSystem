package org.sltech.hinkle.appointment.DataAccessLayer;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;

import java.util.UUID;

@Entity
@Table(name = "employee_service_capacity", uniqueConstraints =
@UniqueConstraint(name = "uk_employee_service", columnNames = {"employee_id", "service_id"}))
public class EmployeeServiceCapacity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Getter
    @Column(name = "employee_id", nullable = false)
    private String employeeId;

    @Getter
    @Column(name = "service_id", nullable = false)
    private UUID serviceId;

    @Getter
    @Column(nullable = false)
    private int capacity;

    @Column(nullable = false)
    private boolean active = true;

    protected EmployeeServiceCapacity() {}

    public EmployeeServiceCapacity(String employeeId, UUID serviceId, int capacity) {
        this.employeeId = employeeId;
        this.serviceId = serviceId;
        this.capacity = capacity;
    }

}