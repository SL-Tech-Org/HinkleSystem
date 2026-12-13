package org.sltech.hinkle.schedule.DataMapper;

import java.time.LocalDateTime;
import java.util.UUID;

public record Shift(
        UUID id,
        String employeeId,
        LocalDateTime startsAt,
        LocalDateTime endsAt) {}