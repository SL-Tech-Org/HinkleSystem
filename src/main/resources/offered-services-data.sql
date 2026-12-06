INSERT INTO offered_services (name, summary, description, active)
SELECT service.name, service.summary, service.description, TRUE
FROM (VALUES
          (
              'Exterior Wash',
              'Hand wash for the outside of your vehicle.',
              'Wash and rinse the body, clean the exterior glass and wheels, and dry the vehicle.'
          ),
          (
              'Interior & Exterior Wash',
              'Cleaning inside and outside in one visit.',
              'Wash the exterior, vacuum the seats and mats, and clean interior surfaces and windows.'
          ),
          (
              'Floor Mat Shampooing',
              'Deep cleaning for floor mats.',
              'Shampoo the floor mats, brush away dirt, and extract the remaining cleaning product.'
          ),
          (
              'Full Shampoo (Seats & Floor Mats)',
              'Deep cleaning for fabric seats and floor mats.',
              'Shampoo the fabric seats and floor mats, then extract dirt and cleaning residue.'
          ),
          (
              'Leather Cleaning & Treatment',
              'Cleaning and treatment for leather surfaces.',
              'Clean the leather surfaces and apply a treatment suited to the material.'
          ),
          (
              'Full Interior & Exterior Detailing',
              'Thorough cleaning inside and outside the vehicle.',
              'Detail the interior and exterior, including trim and hard-to-reach areas.'
          ),
          (
              'Salt Stain Removal (per item)',
              'Targeted removal of salt residue.',
              'Treat salt buildup on the affected item.'
          ),
          (
              'Professional Waxing',
              'Exterior preparation followed by an application of wax.',
              'Clean and dry the exterior, then apply wax to the paint.'
          ),
          (
              'Engine Cleaning',
              'Cleaning for the engine compartment.',
              'Clean accessible surfaces in the engine compartment.'
          ),
          (
              'Headlight Polishing',
              'Cleaning and polishing for headlight lenses.',
              'Clean and polish the exterior surfaces of the headlight lenses.'
          ),
          (
              'Exterior Decontamination',
              'Removal of contaminants from exterior surfaces.',
              'Treat the exterior to remove residue that remains after washing.'
          ),
          (
              'Rim Cleaning (per wheel)',
              'Cleaning for an individual wheel rim.',
              'Clean dirt and residue from the selected rim.'
          ),
          (
              'Spot Stain Removal (per spot)',
              'Targeted treatment for an individual stain.',
              'Treat the affected spot based on the surface and type of stain.'
          ),
          (
              'Paint Touch-Up',
              'Touch-up for a small area of damaged paint.',
              'Apply touch-up paint to the affected area.'
          )
     ) AS service(name, summary, description)
WHERE NOT EXISTS (
    SELECT 1
    FROM offered_services existing
    WHERE existing.name = service.name
);