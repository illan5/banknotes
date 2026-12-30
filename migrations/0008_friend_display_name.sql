-- How a friend appears on the public pages. NULL shows the full name, as before.
ALTER TABLE friends ADD COLUMN display_name TEXT;
