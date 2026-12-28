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

INSERT INTO customer (customer_id, firebase_uid, first_name, last_name, phone_number, email, role)
VALUES (
           'd1000000-0000-4000-8000-000000000001',
           'demo-schedule-customer',
           'Alex',
           'Demo',
           '514-555-0101',
           'schedule-demo@example.invalid',
           'CUSTOMER'
       )
    ON CONFLICT (customer_id) DO NOTHING;

INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type)
VALUES (
           'd1000000-0000-4000-8000-000000000002',
           'd1000000-0000-4000-8000-000000000001',
           'Demo sedan',
           'CAR'
       )
    ON CONFLICT (vehicle_id) DO NOTHING;

-- Local calendar fixtures. Week offsets are relative to the current Monday.
WITH staff (employee_id, staff_index) AS (
    VALUES
        ('demo-hicham', 0),
        ('demo-abdellatif', 1),
        ('demo-samir', 2),
        ('demo-mahran', 3),
        ('demo-kader', 4)
),
     workdays AS (
         SELECT date_trunc('week', CURRENT_DATE)::date
           + week_offset * 7 + day_offset AS work_date,
             week_offset,
                day_offset
         FROM generate_series(-4, 8) AS weeks(week_offset)
                  CROSS JOIN generate_series(0, 6) AS days(day_offset)
     ),
     seeded_shifts AS (
INSERT INTO schedules (id, employee_id, starts_at, ends_at)
SELECT gen_random_uuid(), staff.employee_id,
       workdays.work_date + CASE
                                WHEN workdays.day_offset = 6 THEN TIME '08:30'
                                ELSE TIME '08:00'
           END,
       workdays.work_date + TIME '17:00'
FROM staff CROSS JOIN workdays
    ON CONFLICT (employee_id, starts_at, ends_at) DO NOTHING
),
appointment_rounds (start_time, stagger_minutes, busy_days_only, service_offset) AS (
VALUES
    (TIME '09:00', 0, TRUE, 0),
    (TIME '10:30', 15, FALSE, 1),
    (TIME '14:00', 10, FALSE, 2)
    ),
    fixture_services (service_index, service_id, duration_minutes) AS (
VALUES
    (0, 'a1000000-0000-4000-8000-000000000001'::uuid, 15),
    (1, 'a1000000-0000-4000-8000-000000000003'::uuid, 20),
    (2, 'a1000000-0000-4000-8000-000000000004'::uuid, 45)
    ),
    slots AS (
SELECT staff.employee_id,
    fixture.service_id,
    workdays.work_date + rounds.start_time
    + make_interval(mins => staff.staff_index * rounds.stagger_minutes) AS starts_at,
    fixture.duration_minutes,
    CASE
    WHEN rounds.busy_days_only THEN 'CONFIRMED'
    WHEN (staff.staff_index + workdays.day_offset) % 5 = 0 THEN 'CANCELLED'
    WHEN (staff.staff_index + workdays.day_offset) % 3 = 0 THEN 'PENDING'
    ELSE 'CONFIRMED'
    END AS booking_status
FROM workdays
    CROSS JOIN staff
    CROSS JOIN appointment_rounds rounds
    JOIN fixture_services fixture
ON fixture.service_index = (
    staff.staff_index + workdays.day_offset + workdays.week_offset
    + 4 + rounds.service_offset
    ) % 3
WHERE workdays.week_offset = 0
  AND (
-- Monday: two appointments
    (
    workdays.day_offset = 0
  AND staff.staff_index = 0
  AND NOT rounds.busy_days_only
    )

-- Tuesday: one appointment
   OR (
    workdays.day_offset = 1
  AND staff.staff_index = 1
  AND rounds.start_time = TIME '10:30'
    )

-- Wednesday: five simultaneous appointments
   OR (
    workdays.day_offset = 2
  AND rounds.start_time = TIME '09:00'
    )

-- Friday: four simultaneous appointments
   OR (
    workdays.day_offset = 4
  AND rounds.start_time = TIME '09:00'
  AND staff.staff_index < 4
    )

-- Saturday: one appointment
   OR (
    workdays.day_offset = 5
  AND staff.staff_index = 4
  AND rounds.start_time = TIME '10:30'
    )
    )
    )
INSERT INTO appointment_bookings (
    service_id, employee_id, customer_id, vehicle_id, starts_at, ends_at, status
)
SELECT service.service_id,
       slot.employee_id,
       'd1000000-0000-4000-8000-000000000001',
       'd1000000-0000-4000-8000-000000000002',
       slot.starts_at,
       slot.starts_at + make_interval(mins => slot.duration_minutes),
       slot.booking_status
FROM slots slot
         JOIN offered_services service ON service.service_id = slot.service_id
WHERE NOT EXISTS (
    SELECT 1
    FROM appointment_bookings booking
    WHERE booking.customer_id = 'd1000000-0000-4000-8000-000000000001'
);

-- SLH-106 fixtures for past bookings, the online cutoff, and cancelled bookings.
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
    SELECT 1
    FROM appointment_bookings
    WHERE customer_id = 'd1060000-0000-4000-8000-000000000001'
);
