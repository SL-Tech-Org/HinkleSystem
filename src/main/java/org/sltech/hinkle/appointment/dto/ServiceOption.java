package org.sltech.hinkle.appointment.dto;

import java.util.List;
import java.util.UUID;

public record ServiceOption(
        UUID id,
        String name,
        String summary,
        String description,
        List<String> inclusions,
        int durationMinutes,
        int minDuration,
        int maxDuration) {}
