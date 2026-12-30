-- Every photo of a friend is turned into a drawing. The original stays private, and an admin
-- chooses which of the two is public. `photo_key` is the public copy of the chosen one.
ALTER TABLE friends ADD COLUMN pending_drawing_key TEXT;
ALTER TABLE friends ADD COLUMN original_key TEXT;
ALTER TABLE friends ADD COLUMN drawing_key TEXT;
ALTER TABLE friends ADD COLUMN shows_original INTEGER NOT NULL DEFAULT 0 CHECK (shows_original IN (0, 1));

-- Photos approved before this were published as they were
UPDATE friends SET shows_original = 1 WHERE photo_key IS NOT NULL;
