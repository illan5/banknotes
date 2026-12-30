-- People who brought banknotes, instead of a free-text name on each banknote
CREATE TABLE friends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

INSERT INTO friends (name)
SELECT DISTINCT obtained_by FROM banknotes WHERE obtained_by IS NOT NULL ORDER BY id;

ALTER TABLE banknotes ADD COLUMN friend_id INTEGER REFERENCES friends (id);
UPDATE banknotes SET friend_id = (SELECT id FROM friends WHERE name = obtained_by);
ALTER TABLE banknotes DROP COLUMN obtained_by;

CREATE INDEX banknotes_by_friend ON banknotes (friend_id);
