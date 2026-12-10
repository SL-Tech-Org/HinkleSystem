ALTER TABLE appointment_bookings
    ADD COLUMN customer_id UUID REFERENCES customer(customer_id),
    ADD COLUMN vehicle_id UUID REFERENCES vehicle(vehicle_id);

CREATE INDEX ix_appointment_bookings_customer
    ON appointment_bookings (customer_id);

CREATE INDEX ix_appointment_bookings_vehicle
    ON appointment_bookings (vehicle_id);
