-- Requests are no longer assigned to one admin. This also drops the foreign key and the index of the column.
ALTER TABLE service_requests DROP COLUMN assignee_id;
