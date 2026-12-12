ALTER TABLE vehicle ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE appointment_bookings
    ADD COLUMN vehicle_label VARCHAR(100),
    ADD COLUMN vehicle_type VARCHAR(20);

UPDATE appointment_bookings a
SET vehicle_label = v.label, vehicle_type = v.vehicle_type
FROM vehicle v
WHERE a.vehicle_id = v.vehicle_id;
