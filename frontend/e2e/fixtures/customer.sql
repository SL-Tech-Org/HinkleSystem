INSERT INTO customer (
    customer_id,
    firebase_uid,
    first_name,
    last_name,
    phone_number,
    email,
    role
)
VALUES (
           gen_random_uuid(),
           :'customer_uid',
           'E2E',
           'Customer',
           '5145550100',
           :'customer_email',
           'CUSTOMER'
       )
    ON CONFLICT (firebase_uid) DO NOTHING;