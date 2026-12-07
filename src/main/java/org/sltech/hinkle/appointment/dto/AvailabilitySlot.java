package org.sltech.hinkle.appointment.dto;

import java.time.LocalDateTime;

public record AvailabilitySlot(
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        boolean available,
        int availableCapacity) {}
