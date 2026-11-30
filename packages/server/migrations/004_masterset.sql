-- MS (Masterset): az angol set-masterset-ek önálló gyűjteménye. A `card` táblával azonos
-- alakú, de külön tábla, így a két gyűjtemény lapjai nem keverednek. A nyelv mindig angol.
CREATE TABLE ms_card (
  id               INTEGER PRIMARY KEY,
  owned            INTEGER NOT NULL DEFAULT 0 CHECK (owned IN (0,1)),
  on_the_way       INTEGER NOT NULL DEFAULT 0 CHECK (on_the_way IN (0,1)),
  pokemon          TEXT NOT NULL,
  set_name         TEXT NOT NULL,
  set_code         TEXT,
  card_number      TEXT NOT NULL,
  finish_id        INTEGER NOT NULL REFERENCES finish(id),
  language_id      INTEGER NOT NULL REFERENCES language(id),
  note             TEXT NOT NULL DEFAULT '',
  display_id       TEXT NOT NULL,
  image_file       TEXT,
  image_status     TEXT NOT NULL DEFAULT 'pending'
                   CHECK (image_status IN ('pending','exact','fallback','none','error')),
  image_lang_id    INTEGER REFERENCES language(id),
  image_source     TEXT,
  image_checked_at TEXT,
  owned_changed_at TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  natural_key      TEXT NOT NULL UNIQUE
);

CREATE INDEX ms_card_name ON ms_card(pokemon);
CREATE INDEX ms_card_set  ON ms_card(set_name);

-- A felvett setek (a TCGcollector set-azonosítójával), a listázáshoz és a törléshez.
CREATE TABLE ms_set (
  id          INTEGER PRIMARY KEY,
  tc_id       INTEGER NOT NULL UNIQUE,
  name        TEXT NOT NULL UNIQUE,
  code        TEXT,
  imported_at TEXT NOT NULL
);
