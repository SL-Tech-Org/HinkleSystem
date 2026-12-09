DELETE FROM business_hours;

INSERT INTO business_hours (day_of_week, opens_at, closes_at)
VALUES
    ('MONDAY', TIME '08:00', TIME '17:00'),
    ('TUESDAY', TIME '08:00', TIME '17:00'),
    ('WEDNESDAY', TIME '08:00', TIME '17:00'),
    ('THURSDAY', TIME '08:00', TIME '17:00'),
    ('FRIDAY', TIME '08:00', TIME '17:00'),
    ('SATURDAY', TIME '08:00', TIME '17:00'),
    ('SUNDAY', TIME '08:30', TIME '17:00');
