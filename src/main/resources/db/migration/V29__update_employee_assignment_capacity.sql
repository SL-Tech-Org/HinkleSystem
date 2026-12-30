ALTER TABLE appointment_bookings
    ALTER COLUMN employee_id DROP NOT NULL;

INSERT INTO employee_service_capacity (
    employee_id,
    service_id,
    capacity,
    active
)
SELECT
    e.firebase_uid,
    s.service_id,
    1,
    TRUE
FROM employee e
         CROSS JOIN offered_services s
WHERE e.role = 'EMPLOYEE'
    ON CONFLICT (employee_id, service_id) DO NOTHING;