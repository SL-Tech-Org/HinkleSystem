CREATE TABLE discount (
                          discount_id UUID PRIMARY KEY,
                          percentage_off NUMERIC(5, 2) NOT NULL,
                          description VARCHAR(200),
                          start_date DATE NOT NULL,
                          end_date DATE NOT NULL,
                          is_active BOOLEAN NOT NULL DEFAULT TRUE,

                          CONSTRAINT chk_discount_percentage
                              CHECK (percentage_off > 0 AND percentage_off <= 100),

                          CONSTRAINT chk_discount_dates
                              CHECK (end_date >= start_date)
);

ALTER TABLE offered_services
    ADD COLUMN discount_id UUID;

ALTER TABLE offered_services
    ADD CONSTRAINT fk_offered_services_discount
        FOREIGN KEY (discount_id)
            REFERENCES discount(discount_id);