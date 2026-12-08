-- ==================================================
-- Initial Lave-Auto Kimber service catalog
-- ==================================================

INSERT INTO offered_services
(service_id, name, summary, description, active)
VALUES
    (
        'a1000000-0000-4000-8000-000000000001',
        'Exterior Wash',
        'Enjoy a clean exterior, from the wheels to the windows.',
        'The road leaves its mark. Our exterior wash restores the pleasure of seeing your car at its best, with care for the bodywork, wheels and windows.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000002',
        'Interior Cleaning',
        'A refreshed interior for a more enjoyable drive, down to the smallest detail.',
        'Our interior cleaning service provides thorough cleaning of your vehicle''s seats, floor mats, dashboard, center console, doors and interior windows.',
        FALSE
    ),
    (
        'a1000000-0000-4000-8000-000000000003',
        'Interior & Exterior Wash',
        'Combine both for a car that looks as good as it feels.',
        'Enjoy thorough and personalized vehicle cleaning with our complete hand wash service. Unlike automatic car washes, our manual approach provides precise cleaning and special attention to hard-to-reach areas.',
        TRUE
    );

-- ==================================================
-- Exterior Wash inclusions
-- ==================================================

INSERT INTO service_inclusions (service_id, inclusion)
VALUES
    ('a1000000-0000-4000-8000-000000000001', 'Vehicle rinsing'),
    ('a1000000-0000-4000-8000-000000000001', 'Soap application'),
    ('a1000000-0000-4000-8000-000000000001', 'Hand washing of the bodywork'),
    ('a1000000-0000-4000-8000-000000000001', 'Exterior window cleaning'),
    ('a1000000-0000-4000-8000-000000000001', 'Wheel and tire cleaning'),
    ('a1000000-0000-4000-8000-000000000001', 'Rim cleaning'),
    ('a1000000-0000-4000-8000-000000000001', 'Final rinsing'),
    ('a1000000-0000-4000-8000-000000000001', 'Microfiber bodywork drying'),
    ('a1000000-0000-4000-8000-000000000001', 'Window drying'),
    ('a1000000-0000-4000-8000-000000000001', 'Tire dressing'),
    ('a1000000-0000-4000-8000-000000000001', 'Removal of remaining marks and stains');

-- ==================================================
-- Interior Cleaning inclusions
-- ==================================================

INSERT INTO service_inclusions (service_id, inclusion)
VALUES
    ('a1000000-0000-4000-8000-000000000002', 'Interior vacuuming'),
    ('a1000000-0000-4000-8000-000000000002', 'Floor mat cleaning'),
    ('a1000000-0000-4000-8000-000000000002', 'Seat cleaning'),
    ('a1000000-0000-4000-8000-000000000002', 'Dashboard cleaning'),
    ('a1000000-0000-4000-8000-000000000002', 'Center console cleaning'),
    ('a1000000-0000-4000-8000-000000000002', 'Door and panel cleaning'),
    ('a1000000-0000-4000-8000-000000000002', 'Interior window cleaning'),
    ('a1000000-0000-4000-8000-000000000002', 'Floor mat repositioning');

-- ==================================================
-- Interior & Exterior Wash inclusions
-- Combines both main cleaning services
-- ==================================================

INSERT INTO service_inclusions (service_id, inclusion)
SELECT
    'a1000000-0000-4000-8000-000000000003'::UUID,
    inclusion
FROM service_inclusions
WHERE service_id IN (
                     'a1000000-0000-4000-8000-000000000001',
                     'a1000000-0000-4000-8000-000000000002'
    );

-- ==================================================
-- Additional car cleaning and detailing services
-- ==================================================

INSERT INTO offered_services
(service_id, name, summary, description, active)
VALUES
    (
        'a1000000-0000-4000-8000-000000000004',
        'Professional Waxing',
        'Give your vehicle a shiny, waxed finish.',
        'The vehicle is thoroughly washed and dried before wax is applied to the clean bodywork.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000005',
        'Full Shampooing (Seats & Carpets)',
        'Deep cleaning of vehicle seats, floor mats and carpets.',
        'A complete shampooing service for fabric seats, floor mats and carpets to remove accumulated dirt and stains.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000006',
        'Floor Mat & Carpet Shampooing',
        'Thorough shampooing of floor mats and vehicle carpets.',
        'Floor mats and carpets are shampooed, brushed and cleaned using an extractor to remove dirt and cleaning product residue.',
        TRUE
    );

-- ==================================================
-- Professional Waxing inclusions
-- ==================================================

INSERT INTO service_inclusions (service_id, inclusion)
VALUES
    ('a1000000-0000-4000-8000-000000000004', 'Complete vehicle washing'),
    ('a1000000-0000-4000-8000-000000000004', 'Dirt and residue removal'),
    ('a1000000-0000-4000-8000-000000000004', 'Complete bodywork drying'),
    ('a1000000-0000-4000-8000-000000000004', 'Paint surface inspection'),
    ('a1000000-0000-4000-8000-000000000004', 'Wax application');

-- ==================================================
-- Seat Shampooing inclusions
-- ==================================================

INSERT INTO service_inclusions (service_id, inclusion)
VALUES
    ('a1000000-0000-4000-8000-000000000005', 'Fabric cleaning product application'),
    ('a1000000-0000-4000-8000-000000000005', 'Gentle seat brushing'),
    ('a1000000-0000-4000-8000-000000000005', 'Dirt and stain removal'),
    ('a1000000-0000-4000-8000-000000000005', 'Extractor cleaning when necessary'),
    ('a1000000-0000-4000-8000-000000000005', 'Soap and dirt residue removal');

-- ==================================================
-- Floor Mat & Carpet Shampooing inclusions
-- ==================================================

INSERT INTO service_inclusions (service_id, inclusion)
VALUES
    ('a1000000-0000-4000-8000-000000000006', 'Shampoo application'),
    ('a1000000-0000-4000-8000-000000000006', 'Floor mat brushing'),
    ('a1000000-0000-4000-8000-000000000006', 'Carpet cleaning'),
    ('a1000000-0000-4000-8000-000000000006', 'Extractor cleaning'),
    ('a1000000-0000-4000-8000-000000000006', 'Cleaning product residue removal');

-- ==================================================
-- Additional services
-- ==================================================

INSERT INTO offered_services
(service_id, name, summary, description, active)
VALUES
    (
        'a1000000-0000-4000-8000-000000000007',
        'Leather Cleaning & Treatment',
        'Cleaning and care for your vehicle''s leather surfaces.',
        'A service designed to clean and maintain the leather surfaces inside your vehicle.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000008',
        'Interior & Exterior Restoration',
        'Refresh the overall appearance of your vehicle.',
        'A comprehensive detailing service focused on restoring the appearance of your vehicle, inside and out.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000009',
        'Calcium Removal (Per Unit)',
        'Remove accumulated calcium deposits.',
        'A targeted cleaning service for calcium deposits and residue.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000010',
        'Engine Cleaning',
        'Refresh the appearance of your engine compartment.',
        'Cleaning of accumulated dirt and residue in the engine compartment.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000011',
        'Headlight Buffing & Polishing',
        'Restore the appearance of cloudy headlights.',
        'A polishing service designed to improve the clarity and appearance of vehicle headlights.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000012',
        'Decontamination',
        'Remove contaminants from your vehicle''s surfaces.',
        'A detailing service focused on removing accumulated surface contaminants.',
        TRUE
    ),
    (
        'a1000000-0000-4000-8000-000000000013',
        'Rim Cleaning (Per Rim)',
        'Targeted cleaning for individual rims.',
        'Cleaning of accumulated dirt and residue from individual vehicle rims.',
        TRUE
    );

-- ==================================================
-- Full Shampooing additional carpet inclusions
-- ==================================================

INSERT INTO service_inclusions (service_id, inclusion)
SELECT
    'a1000000-0000-4000-8000-000000000005'::UUID,
    inclusion
FROM service_inclusions
WHERE service_id =
      'a1000000-0000-4000-8000-000000000006';