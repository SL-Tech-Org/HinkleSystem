CREATE TABLE employee (
                          employee_id UUID PRIMARY KEY,
                          firebase_uid VARCHAR(128) NOT NULL UNIQUE,
                          first_name VARCHAR(15) NOT NULL,
                          last_name VARCHAR(15) NOT NULL,
                          phone_number VARCHAR(30) NOT NULL,
                          email VARCHAR(254) NOT NULL UNIQUE,
                          role VARCHAR(20) NOT NULL,
                          is_owner BOOLEAN NOT NULL DEFAULT FALSE,
                          hourly_rate NUMERIC(6,3) NOT NULL DEFAULT 0
);
ALTER TABLE employee
ALTER COLUMN hourly_rate TYPE DOUBLE PRECISION
    USING hourly_rate::DOUBLE PRECISION;