ALTER TABLE appointment_status_history ALTER COLUMN previous_status DROP NOT NULL;

-- Existing rows have no reliable creation timestamp. Record their imported initial state
-- without presenting the migration time as the time a customer made the booking.
INSERT INTO appointment_status_history (
    appointment_id, previous_status, new_status, appointment_version,
    reason, changed_by, changed_at
)
SELECT booking.id, NULL,
       COALESCE((SELECT change.previous_status
                 FROM appointment_status_history change
                 WHERE change.appointment_id = booking.id
                   AND change.previous_status IS NOT NULL
                 ORDER BY change.appointment_version
                 LIMIT 1), booking.status),
       0, 'Existing appointment imported', 'system', CURRENT_TIMESTAMP
FROM appointment_bookings booking
WHERE NOT EXISTS (
    SELECT 1 FROM appointment_status_history initial
    WHERE initial.appointment_id = booking.id AND initial.appointment_version = 0
);
