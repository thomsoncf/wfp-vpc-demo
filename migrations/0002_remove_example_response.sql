-- No-op. An earlier revision of 0001_init.sql had an `example_response` column
-- on vpc_service; it was removed from 0001 before the first deploy, so there
-- is nothing to drop here. Kept as a no-op so migration numbering is stable.
SELECT 1;
