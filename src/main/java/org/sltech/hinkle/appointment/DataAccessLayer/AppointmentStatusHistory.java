package org.sltech.hinkle.appointment.DataAccessLayer;

import java.time.Instant;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.sltech.hinkle.appointment.AppointmentStatus;

@Entity
@Table(name = "appointment_status_history")
public class AppointmentStatusHistory {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "appointment_id", nullable = false)
    private Long appointmentId;
    @Enumerated(EnumType.STRING)
    @Column(name = "previous_status", length = 16)
    private AppointmentStatus previousStatus;
    @Enumerated(EnumType.STRING)
    @Column(name = "new_status", nullable = false, length = 16)
    private AppointmentStatus newStatus;
    @Column(name = "appointment_version", nullable = false)
    private long appointmentVersion;
    @Column(nullable = false, length = 500)
    private String reason;
    @Column(name = "changed_by", nullable = false, length = 160)
    private String changedBy;
    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    protected AppointmentStatusHistory() {}

    public AppointmentStatusHistory(Long appointmentId, AppointmentStatus previousStatus,
            AppointmentStatus newStatus, long appointmentVersion, String reason,
            String changedBy, Instant changedAt) {
        this.appointmentId = appointmentId;
        this.previousStatus = previousStatus;
        this.newStatus = newStatus;
        this.appointmentVersion = appointmentVersion;
        this.reason = reason;
        this.changedBy = changedBy;
        this.changedAt = changedAt;
    }

    public Long getAppointmentId() { return appointmentId; }
    public AppointmentStatus getPreviousStatus() { return previousStatus; }
    public AppointmentStatus getNewStatus() { return newStatus; }
    public long getAppointmentVersion() { return appointmentVersion; }
    public String getReason() { return reason; }
    public String getChangedBy() { return changedBy; }
    public Instant getChangedAt() { return changedAt; }
}
