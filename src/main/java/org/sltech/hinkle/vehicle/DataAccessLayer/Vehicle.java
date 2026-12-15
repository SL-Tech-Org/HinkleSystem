package org.sltech.hinkle.vehicle.DataAccessLayer;

import jakarta.persistence.*;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;

import java.util.UUID;

@Entity
@Table(name = "vehicle")
public class Vehicle {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "vehicle_id", nullable = false)
    private UUID vehicleId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @Column(nullable = false, length = 100)
    private String label;

    @Enumerated(EnumType.STRING)
    @Column(name = "vehicle_type", nullable = false, length = 20)
    private VehicleType vehicleType;

    @Column(nullable = false)
    private boolean active = true;

    protected Vehicle() {}

    public Vehicle(Customer customer, String label, VehicleType vehicleType) {
        this.customer = customer;
        this.label = label;
        this.vehicleType = vehicleType;
    }

    public UUID getVehicleId() { return vehicleId; }
    public Customer getCustomer() { return customer; }
    public String getLabel() { return label; }
    public VehicleType getVehicleType() { return vehicleType; }
    public boolean isActive() { return active; }
    public void update(String label, VehicleType vehicleType) {
        this.label = label;
        this.vehicleType = vehicleType;
    }
    public void remove() { this.active = false; }
}
