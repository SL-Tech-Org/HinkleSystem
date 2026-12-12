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
        int maxDuration,
        org.sltech.hinkle.services.PresentationLayer.EnglishContent english) {
    public ServiceOption(UUID id, String name, String summary, String description,
            List<String> inclusions, int durationMinutes, int minDuration, int maxDuration) {
        this(id, name, summary, description, inclusions, durationMinutes, minDuration, maxDuration, null);
    }
}
