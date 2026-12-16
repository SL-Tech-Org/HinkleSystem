package org.sltech.hinkle.appointment.dto;

import java.time.LocalDateTime;

import jakarta.validation.constraints.NotNull;

public record RescheduleAppointmentRequest(
        @NotNull LocalDateTime startsAt
) {}
