-- Texts of the site written from the admin panel. A missing row shows the one in src/i18n.
CREATE TABLE site_texts (
  key TEXT NOT NULL,
  locale TEXT NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (key, locale)
);

-- The owner of the collection is a friend too, and appears with the portrait of the about page
ALTER TABLE friends ADD COLUMN is_owner INTEGER NOT NULL DEFAULT 0 CHECK (is_owner IN (0, 1));
