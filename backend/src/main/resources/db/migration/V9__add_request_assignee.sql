-- The admin who takes care of the request, if anyone does yet.
ALTER TABLE service_requests ADD COLUMN assignee_id BIGINT;
ALTER TABLE service_requests ADD CONSTRAINT fk_service_requests_assignee
    FOREIGN KEY (assignee_id) REFERENCES users (id);

CREATE INDEX ix_service_requests_assignee ON service_requests (assignee_id, created_at);
