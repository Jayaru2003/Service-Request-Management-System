-- An optional note from the person who cancelled the request.
ALTER TABLE request_status_changes ADD COLUMN message VARCHAR(500);
