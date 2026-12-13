package org.sltech.hinkle.appointment.dto;

import java.time.LocalDateTime;

import org.sltech.hinkle.appointment.AppointmentStatus;

public record CustomerAppointmentResponse(
        Long id,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        AppointmentStatus status,
        String serviceName,
        String serviceNameEnglish,
        String vehicleLabel,
        String vehicleType) {}
