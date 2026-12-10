UPDATE offered_services
SET name = 'Exterior Wash',
    summary = 'Hand wash the exterior, wheels, tires and windows.',
    description = 'A careful exterior hand wash, followed by a detailed finish.',
    active = TRUE,
    min_duration = 10,
    max_duration = 20
WHERE service_id = 'a1000000-0000-4000-8000-000000000001';

-- V12 may delete this service on databases without bookings that reference it.
INSERT INTO offered_services
    (service_id, name, summary, description, active, min_duration, max_duration)
VALUES
    ('a1000000-0000-4000-8000-000000000002', 'Interior Cleaning',
     'Clean the cabin, seats, carpets and interior surfaces.',
     'A detailed interior clean, including vacuuming, surface cleaning and finishing the cabin.',
     TRUE, 20, 30)
ON CONFLICT (service_id) DO UPDATE
SET name = EXCLUDED.name,
    summary = EXCLUDED.summary,
    description = EXCLUDED.description,
    active = EXCLUDED.active,
    min_duration = EXCLUDED.min_duration,
    max_duration = EXCLUDED.max_duration;

UPDATE offered_services
SET name = 'Interior & Exterior Hand Wash',
    summary = 'A thorough, personalized hand wash with careful attention to detail.',
    description = 'Give your vehicle a meticulous, personalized hand wash. Unlike an automatic car wash, our manual approach cleans carefully and reaches hard-to-access areas.',
    active = TRUE,
    min_duration = 20,
    max_duration = 20
WHERE service_id = 'a1000000-0000-4000-8000-000000000003';

UPDATE offered_services
SET name = 'Wax Application',
    summary = 'Prepare the paint and apply wax to the clean bodywork.',
    description = 'The vehicle is washed and dried, the paint is checked, and wax is applied to the clean bodywork.',
    active = TRUE,
    min_duration = 30,
    max_duration = 45
WHERE service_id = 'a1000000-0000-4000-8000-000000000004';

UPDATE offered_services
SET name = 'Seat Shampoo',
    summary = 'Deep-clean fabric seats and extract soap and dirt residue.',
    description = 'Shampooing for vehicle seats, using a suitable fabric product and an extractor when needed.',
    active = TRUE,
    min_duration = 120,
    max_duration = 180
WHERE service_id = 'a1000000-0000-4000-8000-000000000005';

UPDATE offered_services
SET name = 'Carpet & Mat Shampoo',
    summary = 'Shampoo carpets and mats, then extract cleaning-product residue.',
    description = 'Deep shampooing for vehicle floor mats and carpets, finished by extracting the product and residue.',
    active = TRUE,
    min_duration = 120,
    max_duration = 180
WHERE service_id = 'a1000000-0000-4000-8000-000000000006';

UPDATE offered_services
SET active = FALSE
WHERE service_id IN (
    'a1000000-0000-4000-8000-000000000007',
    'a1000000-0000-4000-8000-000000000008',
    'a1000000-0000-4000-8000-000000000009',
    'a1000000-0000-4000-8000-000000000010',
    'a1000000-0000-4000-8000-000000000011',
    'a1000000-0000-4000-8000-000000000012',
    'a1000000-0000-4000-8000-000000000013'
);

INSERT INTO offered_services
    (service_id, name, summary, description, active, min_duration, max_duration)
VALUES
    ('a1000000-0000-4000-8000-000000000014', 'Paint Compound',
     'Paint correction tailored to the vehicle and customer request.',
     'The duration depends on the vehicle and the customer request. Allow from 15 minutes up to a full nine-hour business day.',
     TRUE, 15, 540);

DELETE FROM service_inclusions
WHERE service_id IN (
    'a1000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000002',
    'a1000000-0000-4000-8000-000000000003',
    'a1000000-0000-4000-8000-000000000004',
    'a1000000-0000-4000-8000-000000000005',
    'a1000000-0000-4000-8000-000000000006'
);

INSERT INTO service_inclusions (service_id, inclusion)
VALUES
    ('a1000000-0000-4000-8000-000000000001', 'Rinse the vehicle'),
    ('a1000000-0000-4000-8000-000000000001', 'Apply soap'),
    ('a1000000-0000-4000-8000-000000000001', 'Hand-wash the bodywork'),
    ('a1000000-0000-4000-8000-000000000001', 'Clean the exterior windows'),
    ('a1000000-0000-4000-8000-000000000001', 'Wash the wheels and tires'),
    ('a1000000-0000-4000-8000-000000000001', 'Clean the rims'),
    ('a1000000-0000-4000-8000-000000000001', 'Rinse thoroughly'),
    ('a1000000-0000-4000-8000-000000000001', 'Dry the bodywork with a microfiber cloth'),
    ('a1000000-0000-4000-8000-000000000001', 'Dry the windows'),
    ('a1000000-0000-4000-8000-000000000001', 'Apply tire dressing'),
    ('a1000000-0000-4000-8000-000000000001', 'Remove remaining marks and stains'),
    ('a1000000-0000-4000-8000-000000000002', 'Vacuum the vehicle'),
    ('a1000000-0000-4000-8000-000000000002', 'Clean the floor mats'),
    ('a1000000-0000-4000-8000-000000000002', 'Clean the seats'),
    ('a1000000-0000-4000-8000-000000000002', 'Clean the dashboard'),
    ('a1000000-0000-4000-8000-000000000002', 'Clean the center console'),
    ('a1000000-0000-4000-8000-000000000002', 'Clean the doors and panels'),
    ('a1000000-0000-4000-8000-000000000002', 'Clean the interior windows'),
    ('a1000000-0000-4000-8000-000000000002', 'Put the floor mats back in place'),
    ('a1000000-0000-4000-8000-000000000004', 'Wash the entire vehicle'),
    ('a1000000-0000-4000-8000-000000000004', 'Remove dirt and residue'),
    ('a1000000-0000-4000-8000-000000000004', 'Dry the bodywork completely'),
    ('a1000000-0000-4000-8000-000000000004', 'Check that the paint is clean'),
    ('a1000000-0000-4000-8000-000000000004', 'Apply wax'),
    ('a1000000-0000-4000-8000-000000000005', 'Apply the fabric-appropriate product'),
    ('a1000000-0000-4000-8000-000000000005', 'Brush the seats gently'),
    ('a1000000-0000-4000-8000-000000000005', 'Clean stains and dirt'),
    ('a1000000-0000-4000-8000-000000000005', 'Use an extractor when needed'),
    ('a1000000-0000-4000-8000-000000000005', 'Extract soap and dirt residue'),
    ('a1000000-0000-4000-8000-000000000006', 'Apply shampoo'),
    ('a1000000-0000-4000-8000-000000000006', 'Brush the mats'),
    ('a1000000-0000-4000-8000-000000000006', 'Clean the floor carpets'),
    ('a1000000-0000-4000-8000-000000000006', 'Use an extractor'),
    ('a1000000-0000-4000-8000-000000000006', 'Remove cleaning-product residue');

INSERT INTO service_inclusions (service_id, inclusion)
SELECT 'a1000000-0000-4000-8000-000000000003', inclusion
FROM service_inclusions
WHERE service_id IN (
    'a1000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000002'
);
