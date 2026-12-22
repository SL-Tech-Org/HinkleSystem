-- Run from the repository root in PowerShell against the local review database:
-- Get-Content -Raw scripts/seed-slh106-appointments.sql | docker compose exec -T db psql -X -U hinkle -d hinkle_pr30 -v ON_ERROR_STOP=1
-- The script preserves the nine test bookings on repeat runs.

BEGIN;

DO $guard$
BEGIN
    IF current_database() NOT IN ('hinkle_pr30', 'hinkle_slh106') THEN
        RAISE EXCEPTION 'Run the SLH-106 seed against a dedicated local review database';
    END IF;
END $guard$;

INSERT INTO customer (customer_id, firebase_uid, first_name, last_name, phone_number, email, role)
VALUES ('d1060000-0000-4000-8000-000000000001', 'demo-slh106-schedule-customer',
        'SLH-106', 'Test Customer', '514-555-0106', 'slh106-schedule@example.invalid', 'CUSTOMER')
ON CONFLICT (customer_id) DO NOTHING;

INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type, active)
VALUES ('d1060000-0000-4000-8000-000000000002', 'd1060000-0000-4000-8000-000000000001',
        'SLH-106 test car', 'CAR', TRUE)
ON CONFLICT (vehicle_id) DO NOTHING;

WITH toronto AS (
    SELECT date_trunc('hour', now() AT TIME ZONE 'America/Toronto') AS base
), fixtures (hours_from_base, status) AS (
    VALUES (-30, 'CONFIRMED'), (-27, 'COMPLETED'), (-3, 'CONFIRMED'),
           (3, 'CONFIRMED'), (18, 'CONFIRMED'), (21, 'CONFIRMED'),
           (45, 'CONFIRMED'), (47, 'CONFIRMED'), (70, 'CANCELLED')
), service AS (
    SELECT service_id FROM offered_services
    WHERE active AND name = 'Exterior Wash'
    ORDER BY service_id
    LIMIT 1
)
INSERT INTO appointment_bookings
    (service_id, employee_id, customer_id, vehicle_id, starts_at, ends_at, status, vehicle_label, vehicle_type)
SELECT service.service_id, 'demo-slh106',
       'd1060000-0000-4000-8000-000000000001', 'd1060000-0000-4000-8000-000000000002',
       toronto.base + make_interval(hours => fixtures.hours_from_base),
       toronto.base + make_interval(hours => fixtures.hours_from_base, mins => 20),
       fixtures.status, 'SLH-106 test car', 'CAR'
FROM toronto CROSS JOIN fixtures CROSS JOIN service
WHERE NOT EXISTS (
    SELECT 1 FROM appointment_bookings
    WHERE customer_id = 'd1060000-0000-4000-8000-000000000001'
);

DO $verify$
BEGIN
    IF (SELECT count(*) FROM appointment_bookings
        WHERE customer_id = 'd1060000-0000-4000-8000-000000000001') <> 9 THEN
        RAISE EXCEPTION 'Expected nine SLH-106 test bookings after seeding';
    END IF;
END $verify$;

SELECT id, starts_at, status
FROM appointment_bookings
WHERE customer_id = 'd1060000-0000-4000-8000-000000000001'
ORDER BY starts_at;

COMMIT;
