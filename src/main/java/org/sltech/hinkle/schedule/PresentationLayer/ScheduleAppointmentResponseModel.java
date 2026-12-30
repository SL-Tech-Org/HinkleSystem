package org.sltech.hinkle.schedule.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.sltech.hinkle.appointment.AppointmentStatus;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ScheduleAppointmentResponseModel {

    private Long id;
    private List<String> assignedEmployeeIds = List.of();
    private LocalDateTime startsAt;
    private LocalDateTime endsAt;
    private AppointmentStatus status;
    private ScheduleServiceNameResponseModel service;
    private boolean conflict;

    public boolean isUnassigned() {
        return assignedEmployeeIds.isEmpty();
    }

    public String getEmployeeId() {
        return assignedEmployeeIds.isEmpty()
                ? null
                : assignedEmployeeIds.getFirst();
    }
}