package org.sltech.hinkle.appointment.dto;

import jakarta.validation.constraints.NotNull;
import org.sltech.hinkle.appointment.AppointmentStatus;

public record UpdateAppointmentStatusRequest(@NotNull AppointmentStatus status) {}