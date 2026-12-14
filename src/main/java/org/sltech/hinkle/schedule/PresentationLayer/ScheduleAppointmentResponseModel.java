package org.sltech.hinkle.schedule.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.sltech.hinkle.appointment.AppointmentStatus;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ScheduleAppointmentResponseModel {
    private Long id;
    private String employeeId;
    private LocalDateTime startsAt;
    private LocalDateTime endsAt;
    private AppointmentStatus status;
    private ScheduleServiceNameResponseModel service;
    private boolean conflict;
}
