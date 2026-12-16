package org.sltech.hinkle.appointment.dto;

import java.time.Instant;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistory;

public record AppointmentHistoryResponse(
        AppointmentStatus previousStatus, AppointmentStatus newStatus, long version,
        String reason, String changedBy, Instant changedAt) {
    public static AppointmentHistoryResponse from(AppointmentStatusHistory history) {
        return new AppointmentHistoryResponse(history.getPreviousStatus(), history.getNewStatus(),
                history.getAppointmentVersion(), history.getReason(), history.getChangedBy(),
                history.getChangedAt());
    }
}
