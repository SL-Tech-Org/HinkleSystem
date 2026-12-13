package org.sltech.hinkle.schedule.DataMapper;

import org.sltech.hinkle.appointment.AppointmentStatus;

import java.time.LocalDateTime;

public record Entry(
        Long id,
        String employeeId,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        AppointmentStatus status,
        ServiceName service,
        boolean conflict) {

}
