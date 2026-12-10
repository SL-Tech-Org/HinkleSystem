-- Keep the seeded service inactive wherever appointments still reference it.
SELECT service_id
FROM offered_services
WHERE service_id = 'a1000000-0000-4000-8000-000000000002'
FOR UPDATE;

UPDATE offered_services
SET active = FALSE
WHERE service_id = 'a1000000-0000-4000-8000-000000000002';

-- Capacity has its own foreign key. Delete it only when deleting the service.
DELETE FROM employee_service_capacity
WHERE service_id = 'a1000000-0000-4000-8000-000000000002'
  AND NOT EXISTS (
      SELECT 1 FROM appointment_bookings
      WHERE service_id = 'a1000000-0000-4000-8000-000000000002'
  );

DELETE FROM offered_services
WHERE service_id = 'a1000000-0000-4000-8000-000000000002'
  AND NOT EXISTS (
      SELECT 1 FROM appointment_bookings
      WHERE service_id = 'a1000000-0000-4000-8000-000000000002'
  );
