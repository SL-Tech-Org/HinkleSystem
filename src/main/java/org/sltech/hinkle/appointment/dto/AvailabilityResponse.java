package org.sltech.hinkle.appointment.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record AvailabilityResponse(
        UUID serviceId,
        LocalDate date,
        int durationMinutes,
        List<AvailabilitySlot> slots) {}
