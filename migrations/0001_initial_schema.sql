CREATE TABLE currencies (
  code TEXT PRIMARY KEY CHECK (length(code) = 3),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE currency_translations (
  currency_code TEXT NOT NULL REFERENCES currencies (code),
  locale TEXT NOT NULL,
  name TEXT NOT NULL,
  countries TEXT NOT NULL,
  PRIMARY KEY (currency_code, locale)
);

CREATE TABLE banknotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  currency_code TEXT NOT NULL REFERENCES currencies (code),
  country_code TEXT NOT NULL CHECK (length(country_code) = 2),
  denomination REAL NOT NULL CHECK (denomination > 0),
  year INTEGER,
  obtained_by TEXT,
  front_photo_key TEXT,
  back_photo_key TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published'))
);

CREATE INDEX banknotes_by_status_currency ON banknotes (status, currency_code);

CREATE TABLE banknote_translations (
  banknote_id INTEGER NOT NULL REFERENCES banknotes (id) ON DELETE CASCADE,
  locale TEXT NOT NULL,
  description TEXT NOT NULL,
  PRIMARY KEY (banknote_id, locale)
);

CREATE TABLE exchange_rates (
  currency_code TEXT PRIMARY KEY REFERENCES currencies (code),
  units_per_eur REAL NOT NULL CHECK (units_per_eur > 0),
  rate_date TEXT NOT NULL,
  is_fixed INTEGER NOT NULL DEFAULT 0 CHECK (is_fixed IN (0, 1))
);
