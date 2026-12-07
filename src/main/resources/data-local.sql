-- Local appointment fixtures reference the existing service catalog.
INSERT INTO business_hours (day_of_week, opens_at, closes_at)
SELECT days.day_of_week, TIME '09:00', TIME '17:00'
FROM (VALUES ('MONDAY'), ('TUESDAY'), ('WEDNESDAY'), ('THURSDAY'), ('FRIDAY')) AS days(day_of_week)
WHERE NOT EXISTS (
    SELECT 1
    FROM business_hours hours
    WHERE hours.day_of_week = days.day_of_week
      AND hours.opens_at = TIME '09:00'
);

INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active)
SELECT 'demo-technician-1', service.service_id, 1, TRUE
FROM offered_services service
WHERE service.service_id IN ('a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000003')
  AND NOT EXISTS (
    SELECT 1 FROM employee_service_capacity capacity
    WHERE capacity.employee_id = 'demo-technician-1'
      AND capacity.service_id = service.service_id
);

INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active)
SELECT 'demo-technician-2', service.service_id, 1, TRUE
FROM offered_services service
WHERE service.service_id = 'a1000000-0000-4000-8000-000000000001'
  AND NOT EXISTS (
    SELECT 1 FROM employee_service_capacity capacity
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
    SELECT 1 FROM appointment_bookings booking
    WHERE booking.employee_id = 'demo-technician-1'
      AND booking.starts_at = (CURRENT_DATE + 1) + TIME '10:00'
);