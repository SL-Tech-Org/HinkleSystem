CREATE TABLE vehicle (
    vehicle_id UUID PRIMARY KEY,
    customer_id UUID NOT NULL REFERENCES customer(customer_id),
    label VARCHAR(100) NOT NULL,
    vehicle_type VARCHAR(20) NOT NULL,
    CONSTRAINT ck_vehicle_label CHECK (TRIM(label) <> ''),
    CONSTRAINT ck_vehicle_type CHECK (vehicle_type IN ('CAR', 'SUV', 'TRUCK', 'PICKUP_TRUCK'))
);

CREATE INDEX idx_vehicle_customer_id ON vehicle(customer_id);
