package org.sltech.hinkle.appointment.dto;

public record EmployeeAssignmentOption(
        String employeeId,
        String firstName,
        String lastName,
        boolean available,
        boolean assigned
) {}
