ALTER TABLE offered_services
    ADD COLUMN min_duration INTEGER,
    ADD COLUMN max_duration INTEGER,
    ADD COLUMN image_data_url TEXT;
UPDATE offered_services SET min_duration = duration_minutes, max_duration = duration_minutes
    WHERE duration_minutes IS NOT NULL;
ALTER TABLE offered_services ADD CONSTRAINT ck_service_duration_range CHECK (
    (min_duration IS NULL AND max_duration IS NULL) OR
    (min_duration IS NOT NULL AND max_duration IS NOT NULL AND
     min_duration > 0 AND max_duration >= min_duration)
);
ALTER TABLE offered_services DROP COLUMN duration_minutes;
CREATE TABLE service_price (
    service_price_id UUID PRIMARY KEY,
    service_id UUID NOT NULL REFERENCES offered_services(service_id) ON DELETE CASCADE,
    vehicle_type VARCHAR(20) NOT NULL,
    method_type VARCHAR(20) NOT NULL,
    pricing_type VARCHAR(100),
    amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency = 'CAD'),
    CONSTRAINT uk_service_price UNIQUE (service_id, vehicle_type, method_type),
    CONSTRAINT ck_service_price_vehicle CHECK (vehicle_type IN ('CAR','SUV','TRUCK','PICKUP_TRUCK')),
    CONSTRAINT ck_service_price_method CHECK (method_type IN ('BY_HAND','BY_MACHINE','NOT_APPLICABLE'))
);
