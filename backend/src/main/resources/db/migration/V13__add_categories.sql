-- Admins manage the categories, so they are rows instead of a fixed list.
-- A category is deactivated, never deleted, because old requests and the edit history still refer to it.
CREATE TABLE categories (
    code   VARCHAR(20) PRIMARY KEY, -- Never changes, unlike the name
    name   VARCHAR(40) NOT NULL,
    active BOOLEAN     NOT NULL DEFAULT TRUE
);

CREATE UNIQUE INDEX uq_categories_name ON categories (lower(name));

INSERT INTO categories (code, name) VALUES
    ('TECHNICAL', 'Technical'),
    ('BILLING', 'Billing'),
    ('ACCOUNT', 'Account'),
    ('OTHER', 'Other');

-- Numbers the codes of new categories.
CREATE SEQUENCE category_codes;

ALTER TABLE service_requests DROP CONSTRAINT ck_service_requests_category;
ALTER TABLE service_requests ADD CONSTRAINT fk_service_requests_category
    FOREIGN KEY (category) REFERENCES categories (code);
