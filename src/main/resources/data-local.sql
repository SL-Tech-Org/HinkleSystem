-- Local-only sample records so the availability flow can be previewed.
INSERT INTO bookable_services (name, duration_minutes, active)
SELECT 'Exterior wash', 30, TRUE
WHERE NOT EXISTS (SELECT 1 FROM bookable_services WHERE name = 'Exterior wash');

INSERT INTO bookable_services (name, duration_minutes, active)
SELECT 'Interior cleaning', 45, TRUE
WHERE NOT EXISTS (SELECT 1 FROM bookable_services WHERE name = 'Interior cleaning');

INSERT INTO bookable_services (name, duration_minutes, active)
SELECT 'Complete wash', 60, TRUE
WHERE NOT EXISTS (SELECT 1 FROM bookable_services WHERE name = 'Complete wash');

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
SELECT 'demo-technician-1', service.id, 1, TRUE
FROM bookable_services service
WHERE service.name IN ('Exterior wash', 'Interior cleaning', 'Complete wash')
  AND NOT EXISTS (
      SELECT 1 FROM employee_service_capacity capacity
      WHERE capacity.employee_id = 'demo-technician-1'
        AND capacity.service_id = service.id
  );

INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active)
SELECT 'demo-technician-2', service.id, 1, TRUE
FROM bookable_services service
WHERE service.name = 'Exterior wash'
  AND NOT EXISTS (
      SELECT 1 FROM employee_service_capacity capacity
      WHERE capacity.employee_id = 'demo-technician-2'
        AND capacity.service_id = service.id
  );

INSERT INTO appointment_bookings (service_id, employee_id, starts_at, ends_at, status)
SELECT service.id, 'demo-technician-1',
       (CURRENT_DATE + 1) + TIME '10:00',
       (CURRENT_DATE + 1) + TIME '10:30',
       'CONFIRMED'
FROM bookable_services service
WHERE service.name = 'Exterior wash'
  AND NOT EXISTS (
      SELECT 1 FROM appointment_bookings booking
      WHERE booking.employee_id = 'demo-technician-1'
        AND booking.starts_at = (CURRENT_DATE + 1) + TIME '10:00'
  );
