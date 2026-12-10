package org.sltech.hinkle.appointment.dto;

import java.time.LocalDateTime;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

public record CreateAppointmentRequest(
        @NotNull UUID serviceId,
        @NotNull UUID vehicleId,
        @NotNull LocalDateTime startsAt) {}
