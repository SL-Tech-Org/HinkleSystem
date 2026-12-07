package org.sltech.hinkle.appointment.dto;

import java.time.LocalDate;
import java.util.List;

public record AvailabilityResponse(
        Long serviceId,
        LocalDate date,
        int durationMinutes,
        List<AvailabilitySlot> slots) {}
