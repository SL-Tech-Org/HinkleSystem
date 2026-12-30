CREATE TABLE appointment_employee_assignments (
  appointment_id BIGINT NOT NULL,
  employee_id VARCHAR(160) NOT NULL,

  CONSTRAINT pk_appointment_employee_assignments
      PRIMARY KEY (appointment_id, employee_id),

  CONSTRAINT fk_assignment_appointment
      FOREIGN KEY (appointment_id)
          REFERENCES appointment_bookings(id)
          ON DELETE CASCADE
);

CREATE INDEX ix_appointment_assignments_employee
    ON appointment_employee_assignments(employee_id);

INSERT INTO appointment_employee_assignments (
    appointment_id,
    employee_id
)
SELECT id, employee_id
FROM appointment_bookings
WHERE employee_id IS NOT NULL;

ALTER TABLE appointment_bookings
    ALTER COLUMN employee_id DROP NOT NULL;