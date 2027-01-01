-- The number printed on each banknote, as it is written on it. NULL when it is not known.
ALTER TABLE banknotes ADD COLUMN serial_number TEXT;
