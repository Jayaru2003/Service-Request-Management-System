-- Lets "contains" searches use an index. The expressions must match the ones built by TextSearch.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX ix_service_requests_title_trgm ON service_requests USING gin (lower(title) gin_trgm_ops);
CREATE INDEX ix_service_requests_description_trgm ON service_requests USING gin (lower(description) gin_trgm_ops);
