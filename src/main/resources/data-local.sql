-- -- Local appointment fixtures use Lave-Auto Kimber's published operating hours.
-- DELETE FROM business_hours
-- WHERE closes_at <> TIME '17:00'
--    OR (day_of_week = 'SUNDAY' AND opens_at <> TIME '08:30')
--    OR (day_of_week <> 'SUNDAY' AND opens_at <> TIME '08:00');
--
-- INSERT INTO business_hours (day_of_week, opens_at, closes_at)
-- VALUES
--     ('MONDAY', TIME '08:00', TIME '17:00'),
--     ('TUESDAY', TIME '08:00', TIME '17:00'),
--     ('WEDNESDAY', TIME '08:00', TIME '17:00'),
--     ('THURSDAY', TIME '08:00', TIME '17:00'),
--     ('FRIDAY', TIME '08:00', TIME '17:00'),
--     ('SATURDAY', TIME '08:00', TIME '17:00'),
--     ('SUNDAY', TIME '08:30', TIME '17:00')
-- ON CONFLICT (day_of_week, opens_at)
-- DO UPDATE SET closes_at = EXCLUDED.closes_at;
--
-- INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active)
-- SELECT 'demo-technician-1', service.service_id, 1, TRUE
-- FROM offered_services service
-- WHERE service.service_id IN (
--     'a1000000-0000-4000-8000-000000000001',
--     'a1000000-0000-4000-8000-000000000002',
--     'a1000000-0000-4000-8000-000000000003',
--     'a1000000-0000-4000-8000-000000000004',
--     'a1000000-0000-4000-8000-000000000005',
--     'a1000000-0000-4000-8000-000000000006',
--     'a1000000-0000-4000-8000-000000000014'
-- )
-- WHERE service.service_id IN ('a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000003')
--   AND NOT EXISTS (
--     SELECT 1 FROM employee_service_capacity capacity
--     WHERE capacity.employee_id = 'demo-technician-1'
--       AND capacity.service_id = service.service_id
-- );
--
-- INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active)
-- SELECT 'demo-technician-2', service.service_id, 1, TRUE
-- FROM offered_services service
-- WHERE service.service_id = 'a1000000-0000-4000-8000-000000000001'
--   AND NOT EXISTS (
--     SELECT 1 FROM employee_service_capacity capacity
--     WHERE capacity.employee_id = 'demo-technician-2'
--       AND capacity.service_id = service.service_id
-- );
--
--
-- INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active)
-- SELECT 'demo-technician-1', service.service_id, 1, TRUE
-- FROM offered_services service
-- WHERE service.service_id IN (
--                              'a1000000-0000-4000-8000-000000000001',
--                              'a1000000-0000-4000-8000-000000000002',
--                              'a1000000-0000-4000-8000-000000000003',
--                              'a1000000-0000-4000-8000-000000000004',
--                              'a1000000-0000-4000-8000-000000000005',
--                              'a1000000-0000-4000-8000-000000000006',
--                              'a1000000-0000-4000-8000-000000000014'
--     )
--   AND NOT EXISTS (
--     SELECT 1
--     FROM employee_service_capacity capacity
--     WHERE capacity.employee_id = 'demo-technician-1'
--       AND capacity.service_id = service.service_id
-- );
--
--
-- INSERT INTO appointment_bookings (service_id, employee_id, starts_at, ends_at, status)
-- SELECT service.service_id, 'demo-technician-1',
--        (CURRENT_DATE + 1) + TIME '10:00',
--        (CURRENT_DATE + 1) + TIME '10:30',
--        'CONFIRMED'
-- FROM offered_services service
-- WHERE service.service_id = 'a1000000-0000-4000-8000-000000000001'
--   AND NOT EXISTS (
--     SELECT 1 FROM appointment_bookings booking
--     WHERE booking.employee_id = 'demo-technician-1'
--       AND booking.starts_at = (CURRENT_DATE + 1) + TIME '10:00'
-- );

-- Local appointment fixtures use Lave-Auto Kimber's published operating hours.
DELETE FROM business_hours
WHERE closes_at <> TIME '17:00'
   OR (day_of_week = 'SUNDAY' AND opens_at <> TIME '08:30')
   OR (day_of_week <> 'SUNDAY' AND opens_at <> TIME '08:00');

INSERT INTO business_hours (day_of_week, opens_at, closes_at)
VALUES
    ('MONDAY', TIME '08:00', TIME '17:00'),
    ('TUESDAY', TIME '08:00', TIME '17:00'),
    ('WEDNESDAY', TIME '08:00', TIME '17:00'),
    ('THURSDAY', TIME '08:00', TIME '17:00'),
    ('FRIDAY', TIME '08:00', TIME '17:00'),
    ('SATURDAY', TIME '08:00', TIME '17:00'),
    ('SUNDAY', TIME '08:30', TIME '17:00')
    ON CONFLICT (day_of_week, opens_at)
DO UPDATE SET closes_at = EXCLUDED.closes_at;

INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active)
SELECT 'demo-technician-1', service.service_id, 1, TRUE
FROM offered_services service
WHERE service.service_id IN (
                             'a1000000-0000-4000-8000-000000000001',
                             'a1000000-0000-4000-8000-000000000002',
                             'a1000000-0000-4000-8000-000000000003',
                             'a1000000-0000-4000-8000-000000000004',
                             'a1000000-0000-4000-8000-000000000005',
                             'a1000000-0000-4000-8000-000000000006',
                             'a1000000-0000-4000-8000-000000000014'
    )
  AND NOT EXISTS (
    SELECT 1
    FROM employee_service_capacity capacity
    WHERE capacity.employee_id = 'demo-technician-1'
      AND capacity.service_id = service.service_id
);

INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active)
SELECT 'demo-technician-2', service.service_id, 1, TRUE
FROM offered_services service
WHERE service.service_id = 'a1000000-0000-4000-8000-000000000001'
  AND NOT EXISTS (
    SELECT 1
    FROM employee_service_capacity capacity
    WHERE capacity.employee_id = 'demo-technician-2'
      AND capacity.service_id = service.service_id
);

INSERT INTO appointment_bookings (service_id, employee_id, starts_at, ends_at, status)
SELECT service.service_id, 'demo-technician-1',
       (CURRENT_DATE + 1) + TIME '10:00',
       (CURRENT_DATE + 1) + TIME '10:30',
       'CONFIRMED'
FROM offered_services service
WHERE service.service_id = 'a1000000-0000-4000-8000-000000000001'
  AND NOT EXISTS (
    SELECT 1
    FROM appointment_bookings booking
    WHERE booking.employee_id = 'demo-technician-1'
      AND booking.starts_at = (CURRENT_DATE + 1) + TIME '10:00'
);
