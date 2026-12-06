CREATE TABLE offered_services (
  service_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  summary VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE service_inclusions (
    service_id UUID NOT NULL,
    inclusion VARCHAR(255) NOT NULL,

    FOREIGN KEY (service_id)
        REFERENCES offered_services(service_id)
        ON DELETE CASCADE
);