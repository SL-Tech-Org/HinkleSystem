CREATE TABLE discount_services (
                                   discount_id UUID NOT NULL,
                                   service_id UUID NOT NULL,

                                   PRIMARY KEY (discount_id, service_id),

                                   CONSTRAINT fk_discount_services_discount
                                       FOREIGN KEY (discount_id)
                                           REFERENCES discount(discount_id)
                                           ON DELETE CASCADE,

                                   CONSTRAINT fk_discount_services_service
                                       FOREIGN KEY (service_id)
                                           REFERENCES offered_services(service_id)
                                           ON DELETE CASCADE
);

-- Preserve existing discount-service associations.
INSERT INTO discount_services (discount_id, service_id)
SELECT discount_id, service_id
FROM offered_services
WHERE discount_id IS NOT NULL;

-- Remove the old one-discount-per-service relationship.
ALTER TABLE offered_services
DROP CONSTRAINT fk_offered_services_discount;

ALTER TABLE offered_services
DROP COLUMN discount_id;

CREATE INDEX idx_discount_services_service_id
    ON discount_services(service_id);
