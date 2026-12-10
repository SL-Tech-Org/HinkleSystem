package org.sltech.hinkle.appointment.dto;

import java.time.LocalDateTime;
import java.util.UUID;

import org.sltech.hinkle.appointment.AppointmentStatus;

public record AppointmentResponse(
        Long id,
        UUID serviceId,
        UUID vehicleId,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        AppointmentStatus status) {}
