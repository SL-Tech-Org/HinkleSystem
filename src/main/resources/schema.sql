CREATE TABLE IF NOT EXISTS service (
    service_id UUID PRIMARY KEY,
    name VARCHAR(100),
    description TEXT,
    min_duration INTEGER,
    max_duration INTEGER,
    service_status VARCHAR(20)
    );