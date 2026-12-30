-- Friends upload their own photo with a personal link. Only the SHA-256 of the token
-- is stored, and the photo stays private until an admin approves it.
ALTER TABLE friends ADD COLUMN photo_key TEXT;
ALTER TABLE friends ADD COLUMN pending_photo_key TEXT;
ALTER TABLE friends ADD COLUMN invite_hash TEXT;
ALTER TABLE friends ADD COLUMN invite_expires_at TEXT;

CREATE UNIQUE INDEX friends_by_invite ON friends (invite_hash);
