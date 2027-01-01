package org.sltech.hinkle.appointment;

import java.time.LocalDateTime;
import java.time.ZoneId;

import org.sltech.hinkle.appointment.BusinessLayer.AppointmentStatusService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class AppointmentStatusScheduler {
    private static final ZoneId BUSINESS_TIME_ZONE = ZoneId.of("America/Toronto");

    private final AppointmentStatusService statuses;

    public AppointmentStatusScheduler(AppointmentStatusService statuses) {
        this.statuses = statuses;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
    public void completePastAppointments() {
        statuses.completePastAppointments(LocalDateTime.now(BUSINESS_TIME_ZONE));
    }
}