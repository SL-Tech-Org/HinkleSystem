package org.sltech.hinkle.appointment.DataAccessLayer;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import lombok.AccessLevel;
import lombok.Getter;
import org.hibernate.annotations.ColumnDefault;
import org.sltech.hinkle.appointment.AppointmentStatus;

@Getter
@Entity
@Table(name = "appointment_bookings")
public class AppointmentBooking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "service_id", nullable = false)
    private UUID serviceId;

    @Column(name = "employee_id")
    private String employeeId;

    @Getter(AccessLevel.NONE)
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
            name = "appointment_employee_assignments",
            joinColumns = @JoinColumn(name = "appointment_id")
    )
    @Column(name = "employee_id", nullable = false, length = 160)
    private Set<String> assignedEmployeeIds = new HashSet<>();

    @Column(name = "customer_id")
    private UUID customerId;

    @Column(name = "vehicle_id")
    private UUID vehicleId;

    @Column(name = "vehicle_label", length = 100)
    private String vehicleLabel;

    @Column(name = "vehicle_type", length = 20)
    private String vehicleType;

    @Column(name = "starts_at", nullable = false)
    private LocalDateTime startsAt;

    @Column(name = "ends_at", nullable = false)
    private LocalDateTime endsAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private AppointmentStatus status = AppointmentStatus.CONFIRMED;

    @Version
    @ColumnDefault("0")
    @Column(nullable = false)
    private long version;

    protected AppointmentBooking() {}

    public AppointmentBooking(
            UUID serviceId,
            String employeeId,
            UUID customerId,
            UUID vehicleId,
            LocalDateTime startsAt,
            LocalDateTime endsAt
    ) {
        this(
                serviceId,
                employeeId,
                customerId,
                vehicleId,
                null,
                null,
                startsAt,
                endsAt
        );
    }

    public AppointmentBooking(
            UUID serviceId,
            String employeeId,
            UUID customerId,
            UUID vehicleId,
            String vehicleLabel,
            String vehicleType,
            LocalDateTime startsAt,
            LocalDateTime endsAt
    ) {
        this.serviceId = serviceId;
        this.employeeId = employeeId;
        this.customerId = customerId;
        this.vehicleId = vehicleId;
        this.vehicleLabel = vehicleLabel;
        this.vehicleType = vehicleType;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
    }

    public Set<String> getAssignedEmployeeIds() {
        return Set.copyOf(assignedEmployeeIds);
    }

    public boolean isUnassigned() {
        return assignedEmployeeIds.isEmpty();
    }

    public void replaceAssignedEmployees(Set<String> employeeIds) {
        Set<String> updatedAssignments = Set.copyOf(employeeIds);

        assignedEmployeeIds.clear();
        assignedEmployeeIds.addAll(updatedAssignments);
    }

    public void changeStatus(AppointmentStatus status) {
        this.status = status;
    }

    public void cancel() {
        changeStatus(AppointmentStatus.CANCELLED);
    }

    public void reschedule(
            LocalDateTime startsAt,
            LocalDateTime endsAt,
            String employeeId
    ) {
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.employeeId = employeeId;
    }
}