ALTER TABLE offered_services
    ADD COLUMN duration_minutes INTEGER CHECK (duration_minutes > 0);

UPDATE offered_services AS service
SET duration_minutes = catalog.duration_minutes
    FROM (VALUES
    (CAST('a1000000-0000-4000-8000-000000000001' AS UUID), 30),
    (CAST('a1000000-0000-4000-8000-000000000002' AS UUID), 45),
    (CAST('a1000000-0000-4000-8000-000000000003' AS UUID), 60)
) AS catalog(service_id, duration_minutes)
WHERE service.service_id = catalog.service_id;

-- Map references only. No legacy service rows are inserted into the catalog.
CREATE TEMPORARY TABLE legacy_service_mapping ON COMMIT DROP AS
SELECT legacy.id AS legacy_id, offered.service_id
FROM bookable_services AS legacy
         JOIN offered_services AS offered
              ON lower(trim(legacy.name)) = lower(trim(offered.name))
                  OR (lower(trim(legacy.name)) = 'complete wash'
                      AND offered.service_id = 'a1000000-0000-4000-8000-000000000003');

-- Refuse ambiguous mappings for existing appointments and employee capacity.
DO $$
BEGIN
    IF EXISTS (
        SELECT referenced.service_id
        FROM (
            SELECT service_id FROM appointment_bookings
            UNION
            SELECT service_id FROM employee_service_capacity
        ) AS referenced
        LEFT JOIN legacy_service_mapping AS mapping
            ON mapping.legacy_id = referenced.service_id
        GROUP BY referenced.service_id
        HAVING count(mapping.service_id) <> 1
    ) THEN
        RAISE EXCEPTION 'Every referenced legacy service must map to exactly one offered service';
END IF;
END;
$$;

ALTER TABLE appointment_bookings ADD COLUMN offered_service_id UUID;
UPDATE appointment_bookings AS booking
SET offered_service_id = mapping.service_id
    FROM legacy_service_mapping AS mapping
WHERE booking.service_id = mapping.legacy_id;

ALTER TABLE employee_service_capacity ADD COLUMN offered_service_id UUID;
UPDATE employee_service_capacity AS capacity
SET offered_service_id = mapping.service_id
    FROM legacy_service_mapping AS mapping
WHERE capacity.service_id = mapping.legacy_id;

ALTER TABLE appointment_bookings
    ALTER COLUMN offered_service_id SET NOT NULL,
DROP COLUMN service_id;
ALTER TABLE appointment_bookings RENAME COLUMN offered_service_id TO service_id;
ALTER TABLE appointment_bookings
    ADD FOREIGN KEY (service_id) REFERENCES offered_services(service_id);

ALTER TABLE employee_service_capacity
    ALTER COLUMN offered_service_id SET NOT NULL,
DROP COLUMN service_id;
ALTER TABLE employee_service_capacity RENAME COLUMN offered_service_id TO service_id;
ALTER TABLE employee_service_capacity
    ADD FOREIGN KEY (service_id) REFERENCES offered_services(service_id),
    ADD CONSTRAINT uk_employee_service UNIQUE (employee_id, service_id);

DROP TABLE bookable_services;