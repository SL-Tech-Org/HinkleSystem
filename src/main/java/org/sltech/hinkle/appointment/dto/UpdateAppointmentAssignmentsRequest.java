package org.sltech.hinkle.appointment.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record UpdateAppointmentAssignmentsRequest(
        @NotNull
        List<@NotBlank @Size(max = 160) String> employeeIds
) {}
