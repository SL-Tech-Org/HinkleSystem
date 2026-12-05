CREATE TABLE customer (
                          customer_id   UUID         PRIMARY KEY,
                          firebase_uid  VARCHAR(255) NOT NULL UNIQUE,
                          first_name    VARCHAR(255),
                          last_name     VARCHAR(255),
                          phone_number  VARCHAR(255),
                          email         VARCHAR(255) UNIQUE,
                          role          VARCHAR(20)  NOT NULL
);