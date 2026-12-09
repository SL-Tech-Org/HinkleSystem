
-- ==================================================
-- V9: Seed initial service prices
-- ==================================================

INSERT INTO service_price
(service_price_id, service_id, vehicle_type, method_type,
 pricing_type, amount, currency)
VALUES

-- Exterior Wash
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000001', 'CAR', 'BY_HAND', 'FIXED', 15, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000001', 'SUV', 'BY_HAND', 'FIXED', 20, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000001', 'PICKUP_TRUCK', 'BY_HAND', 'FIXED', 25, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000001', 'TRUCK', 'BY_HAND', 'FIXED', 40, 'CAD'),

-- Interior Cleaning
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000002', 'CAR', 'BY_HAND', 'FIXED', 15, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000002', 'SUV', 'BY_HAND', 'FIXED', 20, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000002', 'PICKUP_TRUCK', 'BY_HAND', 'FIXED', 25, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000002', 'TRUCK', 'BY_HAND', 'FIXED', 40, 'CAD'),

-- Interior & Exterior Wash
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000003', 'CAR', 'BY_HAND', 'FIXED', 30, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000003', 'SUV', 'BY_HAND', 'FIXED', 35, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000003', 'PICKUP_TRUCK', 'BY_HAND', 'FIXED', 40, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000003', 'TRUCK', 'BY_HAND', 'FIXED', 60, 'CAD'),

-- Professional Waxing: by hand
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000004', 'CAR', 'BY_HAND', 'STARTING_AT', 70, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000004', 'SUV', 'BY_HAND', 'STARTING_AT', 70, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000004', 'PICKUP_TRUCK', 'BY_HAND', 'STARTING_AT', 70, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000004', 'TRUCK', 'BY_HAND', 'STARTING_AT', 70, 'CAD'),

-- Professional Waxing: by machine
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000004', 'CAR', 'BY_MACHINE', 'FIXED', 120, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000004', 'SUV', 'BY_MACHINE', 'FIXED', 120, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000004', 'PICKUP_TRUCK', 'BY_MACHINE', 'FIXED', 120, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000004', 'TRUCK', 'BY_MACHINE', 'FIXED', 120, 'CAD'),

-- Full Shampooing
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000005', 'CAR', 'BY_HAND', 'FIXED', 125, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000005', 'SUV', 'BY_HAND', 'FIXED', 125, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000005', 'PICKUP_TRUCK', 'BY_HAND', 'FIXED', 125, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000005', 'TRUCK', 'BY_HAND', 'FIXED', 125, 'CAD'),

-- Floor Mat & Carpet Shampooing ($4 per mat)
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000006', 'CAR', 'BY_HAND', 'PER_UNIT', 4, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000006', 'SUV', 'BY_HAND', 'PER_UNIT', 4, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000006', 'PICKUP_TRUCK', 'BY_HAND', 'PER_UNIT', 4, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000006', 'TRUCK', 'BY_HAND', 'PER_UNIT', 4, 'CAD'),

-- Leather Cleaning & Treatment
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000007', 'CAR', 'BY_HAND', 'STARTING_AT', 40, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000007', 'SUV', 'BY_HAND', 'STARTING_AT', 40, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000007', 'PICKUP_TRUCK', 'BY_HAND', 'STARTING_AT', 40, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000007', 'TRUCK', 'BY_HAND', 'STARTING_AT', 40, 'CAD'),

-- Interior & Exterior Restoration
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000008', 'CAR', 'BY_HAND', 'STARTING_AT', 150, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000008', 'SUV', 'BY_HAND', 'STARTING_AT', 150, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000008', 'PICKUP_TRUCK', 'BY_HAND', 'STARTING_AT', 150, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000008', 'TRUCK', 'BY_HAND', 'STARTING_AT', 150, 'CAD'),

-- Calcium Removal ($15 per side)
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000009', 'CAR', 'BY_HAND', 'PER_UNIT', 15, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000009', 'SUV', 'BY_HAND', 'PER_UNIT', 15, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000009', 'PICKUP_TRUCK', 'BY_HAND', 'PER_UNIT', 15, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000009', 'TRUCK', 'BY_HAND', 'PER_UNIT', 15, 'CAD'),

-- Engine Cleaning
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000010', 'CAR', 'BY_HAND', 'FIXED', 25, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000010', 'SUV', 'BY_HAND', 'FIXED', 25, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000010', 'PICKUP_TRUCK', 'BY_HAND', 'FIXED', 25, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000010', 'TRUCK', 'BY_HAND', 'FIXED', 25, 'CAD'),

-- Headlight Buffing & Polishing ($20 per headlight)
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000011', 'CAR', 'BY_HAND', 'PER_UNIT', 20, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000011', 'SUV', 'BY_HAND', 'PER_UNIT', 20, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000011', 'PICKUP_TRUCK', 'BY_HAND', 'PER_UNIT', 20, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000011', 'TRUCK', 'BY_HAND', 'PER_UNIT', 20, 'CAD'),

-- Decontamination
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000012', 'CAR', 'BY_HAND', 'STARTING_AT', 70, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000012', 'SUV', 'BY_HAND', 'STARTING_AT', 70, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000012', 'PICKUP_TRUCK', 'BY_HAND', 'STARTING_AT', 70, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000012', 'TRUCK', 'BY_HAND', 'STARTING_AT', 70, 'CAD'),

-- Rim Cleaning ($4 per rim)
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000013', 'CAR', 'BY_HAND', 'PER_UNIT', 4, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000013', 'SUV', 'BY_HAND', 'PER_UNIT', 4, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000013', 'PICKUP_TRUCK', 'BY_HAND', 'PER_UNIT', 4, 'CAD'),
(gen_random_uuid(), 'a1000000-0000-4000-8000-000000000013', 'TRUCK', 'BY_HAND', 'PER_UNIT', 4, 'CAD');
