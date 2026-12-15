CREATE TABLE schedules (
   id UUID PRIMARY KEY,
   employee_id VARCHAR(160) NOT NULL,
   starts_at TIMESTAMP NOT NULL,
   ends_at TIMESTAMP NOT NULL,
   CONSTRAINT ck_schedule_range CHECK (starts_at < ends_at),
   CONSTRAINT uk_schedule_employee_time UNIQUE (employee_id, starts_at, ends_at)
);

CREATE INDEX ix_schedules_time ON schedules (starts_at, ends_at);