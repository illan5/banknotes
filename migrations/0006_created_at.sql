-- When the banknote was added to the collection (ISO 8601, UTC). Set once, never edited.
ALTER TABLE banknotes ADD COLUMN created_at TEXT;
