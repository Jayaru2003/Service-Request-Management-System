-- Set while an account still has a temporary password chosen by an admin.
ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
