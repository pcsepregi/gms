-- A TCGcollectorból felvett lapok (Pokémononként), hogy a képkereső később, kézzel felvett
-- soroknál is innen vehesse a képet (a listaoldalt az app nem tudja magától letölteni).
CREATE TABLE tcgcollector_card (
  tc_id       INTEGER PRIMARY KEY,
  pokemon     TEXT NOT NULL,
  region      TEXT NOT NULL,
  set_name    TEXT NOT NULL,
  set_code    TEXT,
  card_number TEXT NOT NULL,
  image_url   TEXT,
  fetched_at  TEXT NOT NULL
);

CREATE INDEX tcgcollector_card_pokemon ON tcgcollector_card(pokemon);
