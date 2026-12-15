UPDATE offered_services AS service
SET active = catalog.active
FROM (VALUES
    ('a1000000-0000-4000-8000-000000000002'::uuid, FALSE), -- Interior Cleaning
    ('a1000000-0000-4000-8000-000000000007'::uuid, TRUE),  -- Leather Cleaning & Treatment
    ('a1000000-0000-4000-8000-000000000008'::uuid, TRUE),  -- Interior & Exterior Restoration
    ('a1000000-0000-4000-8000-000000000009'::uuid, TRUE),  -- Calcium Removal
    ('a1000000-0000-4000-8000-000000000010'::uuid, TRUE),  -- Engine Cleaning
    ('a1000000-0000-4000-8000-000000000011'::uuid, TRUE),  -- Headlight Buffing & Polishing
    ('a1000000-0000-4000-8000-000000000012'::uuid, TRUE),  -- Decontamination
    ('a1000000-0000-4000-8000-000000000013'::uuid, TRUE)   -- Rim Cleaning
) AS catalog(service_id, active)
WHERE service.service_id = catalog.service_id
  AND service.active IS DISTINCT FROM catalog.active;
