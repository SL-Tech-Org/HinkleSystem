CREATE TABLE customer_email_verification (
     firebase_uid VARCHAR(128) PRIMARY KEY,
     email VARCHAR(254) NOT NULL,
     token_hash VARCHAR(64) NOT NULL UNIQUE,
     firebase_action_code TEXT,
     issued_at TIMESTAMP WITH TIME ZONE NOT NULL,
     expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
     verified_at TIMESTAMP WITH TIME ZONE,

     CONSTRAINT valid_verification_expiry
         CHECK (expires_at > issued_at)
);