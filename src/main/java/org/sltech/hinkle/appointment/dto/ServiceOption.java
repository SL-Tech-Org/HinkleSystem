package org.sltech.hinkle.appointment.dto;

import java.util.UUID;

public record ServiceOption(
        UUID id, String name, int durationMinutes, int minDuration, int maxDuration) {}
