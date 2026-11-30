-- MS szintek: a nyomási változatnál jelölhető, hogy az MS-ben csak a Grand Master szintbe tartozik.
-- Alapértelmezés: az „alap” fajták (Normal, Non-holo, Holo, Reverse Holo és a ball reverse holók) a
-- Base/Master szintbe tartoznak, minden más (stamp, Cosmos Holo stb.) a Grand Master szintbe.
-- A szabály megegyezik a shared `defaultMsGrand` függvénnyel.
ALTER TABLE finish ADD COLUMN ms_grand INTEGER NOT NULL DEFAULT 1 CHECK (ms_grand IN (0,1));

UPDATE finish SET ms_grand = 0
WHERE LOWER(name) IN ('normal', 'non-holo', 'normal holo', 'holo')
   OR (LOWER(name) LIKE '%reverse holo%' AND LOWER(name) NOT LIKE '%stamp%');

-- Új nyomási változat (import, kézi felvétel) ugyanezt az alapértelmezést kapja; később a
-- Beállításokban módosítható.
CREATE TRIGGER finish_ms_grand_default AFTER INSERT ON finish
BEGIN
  UPDATE finish SET ms_grand = 0
  WHERE id = NEW.id
    AND (LOWER(NEW.name) IN ('normal', 'non-holo', 'normal holo', 'holo')
         OR (LOWER(NEW.name) LIKE '%reverse holo%' AND LOWER(NEW.name) NOT LIKE '%stamp%'));
END;
