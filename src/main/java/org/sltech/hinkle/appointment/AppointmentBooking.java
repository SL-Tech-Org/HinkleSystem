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

    @Column(name = "starts_at", nullable = false)
    private LocalDateTime startsAt;

    @Column(name = "ends_at", nullable = false)
    private LocalDateTime endsAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private AppointmentStatus status = AppointmentStatus.CONFIRMED;

    protected AppointmentBooking() {}

    public AppointmentBooking(UUID serviceId, String employeeId, UUID customerId,
                              UUID vehicleId, LocalDateTime startsAt, LocalDateTime endsAt) {
        this.serviceId = serviceId;
        this.employeeId = employeeId;
        this.customerId = customerId;
        this.vehicleId = vehicleId;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.status = AppointmentStatus.CONFIRMED;
    }

    public Long getId() { return id; }
    public UUID getServiceId() { return serviceId; }
    public UUID getCustomerId() { return customerId; }
    public UUID getVehicleId() { return vehicleId; }
    public String getEmployeeId() { return employeeId; }
    public LocalDateTime getStartsAt() { return startsAt; }
    public LocalDateTime getEndsAt() { return endsAt; }
    public AppointmentStatus getStatus() { return status; }
}
