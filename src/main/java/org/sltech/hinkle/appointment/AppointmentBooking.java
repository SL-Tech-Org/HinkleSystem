package org.sltech.hinkle.appointment;

import java.time.LocalDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.hibernate.annotations.ColumnDefault;

@Entity
@Table(name = "appointment_bookings")
public class AppointmentBooking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "service_id", nullable = false)
    private UUID serviceId;

    @Column(name = "employee_id", nullable = false)
    private String employeeId;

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

    public AppointmentBooking(UUID serviceId, String employeeId, UUID customerId,
                              UUID vehicleId, LocalDateTime startsAt, LocalDateTime endsAt) {
        this(serviceId, employeeId, customerId, vehicleId, null, null, startsAt, endsAt);
    }

    public AppointmentBooking(UUID serviceId, String employeeId, UUID customerId,
                              UUID vehicleId, String vehicleLabel, String vehicleType,
                              LocalDateTime startsAt, LocalDateTime endsAt) {
        this.serviceId = serviceId;
        this.employeeId = employeeId;
        this.customerId = customerId;
        this.vehicleId = vehicleId;
        this.vehicleLabel = vehicleLabel;
        this.vehicleType = vehicleType;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
    }

    public Long getId() { return id; }
    public UUID getServiceId() { return serviceId; }
    public UUID getCustomerId() { return customerId; }
    public UUID getVehicleId() { return vehicleId; }
    public String getVehicleLabel() { return vehicleLabel; }
    public String getVehicleType() { return vehicleType; }
    public String getEmployeeId() { return employeeId; }
    public LocalDateTime getStartsAt() { return startsAt; }
    public LocalDateTime getEndsAt() { return endsAt; }
    public AppointmentStatus getStatus() { return status; }
    public long getVersion() { return version; }

    public void cancel() { this.status = AppointmentStatus.CANCELLED; }

    public void reschedule(LocalDateTime startsAt, LocalDateTime endsAt, String employeeId) {
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.employeeId = employeeId;
    }
}
