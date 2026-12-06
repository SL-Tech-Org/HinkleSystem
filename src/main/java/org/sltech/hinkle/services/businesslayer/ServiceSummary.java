package org.sltech.hinkle.services.businesslayer;
import java.util.UUID;

public record ServiceSummary(UUID id, String name, String summary) {
}