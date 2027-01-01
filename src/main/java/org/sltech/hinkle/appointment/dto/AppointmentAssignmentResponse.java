package org.sltech.hinkle.appointment.dto;

import java.util.List;

public record AppointmentAssignmentResponse(
        Long appointmentId,
        List<String> assignedEmployeeIds,
        boolean unassigned
) {}
