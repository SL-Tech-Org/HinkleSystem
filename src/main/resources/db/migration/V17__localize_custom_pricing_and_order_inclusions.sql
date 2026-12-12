ALTER TABLE service_price
    ADD COLUMN english_pricing_label TEXT,
    ADD COLUMN english_pricing_override VARCHAR(100);

ALTER TABLE service_inclusions ADD COLUMN inclusion_order INTEGER;

-- Existing rows have no stored order. Use their current physical order for the initial positions.
WITH positions AS (
    SELECT ctid AS row_location,
           (row_number() OVER (PARTITION BY service_id ORDER BY ctid) - 1)::INTEGER AS position
    FROM service_inclusions
)
UPDATE service_inclusions AS inclusion
SET inclusion_order = positions.position
FROM positions
WHERE inclusion.ctid = positions.row_location;

ALTER TABLE service_inclusions ALTER COLUMN inclusion_order SET NOT NULL;
