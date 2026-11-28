# Binder nézet

A **Binder** menüpont úgy mutatja a gyűjteményt, ahogy a lapok a 12 zsebes (3 sor × 4 oszlop)
gyűjtőlapokon állnak: a megvan és a hiányzó lapoknak is van helyük. A hiányzó lap szürke,
„Hiányzik” jelöléssel; a megrendelt „Úton” jelöléssel.

## Sorrend

A Pokémonok (Lechonk, Oinkologne, Oinkologne ex) egyben, csak időrendben követik egymást.

1. **Nemzetközi blokk**: a szettek megjelenési sorrendjében, azon belül lapszám és nyomási
   változat szerint; minden lapnál a nyelvi változatok egymás után, rögzített sorrendben:
   angol, német, francia, olasz, spanyol, portugál, latin-amerikai spanyol.
2. **Ázsiai blokk**: nyelvenként külön (japán, koreai, egyszerűsített kínai, hagyományos kínai,
   thai, indonéz), mindegyik a saját megjelenési időrendjében.
3. Később felvett más nyelv a végére kerül, nyelvenként.

A promók (pl. SV-P, „... Promos”) minden blokkban a végére kerülnek, saját időrendben és
lapszám szerint; utánuk csak a dátum nélküli szettek lapjai jönnek.

A „Minden nyelv új oldalon kezdődjön” kapcsolóval a nemzetközi blokk és minden ázsiai nyelv
új oldalon indul (a böngésző megjegyzi). Kikapcsolva a lapok folyamatosan jönnek.

A **Pokémon-választó** külön bindert épít a kiválasztott Pokémonokból (egy vagy több): csak
azok lapjai kerülnek bele, a fenti sorrendben, saját oldalszámozással. Kiválasztás nélkül az
összes Pokémon egyben van.

A nyelv- és állapotszűrő nem rendezi át a bindert: csak azokat az oldalakat mutatja,
amelyeken van megfelelő lap, a többi zseb halványan látszik, így az oldalszám mindig a valódi
binderé. Az aktuális oldal az URL-ben van (`/binder?oldal=17`), lapozni a nyilakkal is lehet.

## Megjelenési dátumok

A dátumok a `packages/shared/src/release-dates.ts` táblában vannak, régiónként (nemzetközi,
japán, koreai, kínai, indonéz), a TCGcollector szettlistáiból. A thai és a hagyományos kínai
kiadást a TCGcollector nem vezeti, ezeknél a japán dátum adja a sorrendet; a koreai és az
indonéz, ha a saját listájában nincs, szintén a japánt használja. A keresés szettkód szerint
megy (kötőjel és kis-nagybetű nélkül, `SV-P` = `SVP`), utána szettnév szerint.

Ha egy szett nincs a táblában, a lapjai a blokkjuk végére kerülnek, a zsebben „Nincs dátum”
jelöléssel, és a nézet tetején üzenet sorolja fel ezeket a szetteket. Ilyenkor egy sort kell
a táblába írni: `SZETTKÓD|ÉÉÉÉ-HH-NN|Szett neve`.

### A tábla frissítése

A TCGcollector szettlistája (`https://www.tcgcollector.com/sets/<régió>`, régió: `intl`, `jp`,
`kr`, `cn`, `id`) böngészőben megnyitva, a fejlesztői konzolban ez a részlet kiírja a sorokat:

```js
const m = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
[...document.querySelectorAll('.set-list-item')]
  .map((e) => {
    const d = /^(\w{3}) (\d{2}), (\d{4})$/.exec(
      e.querySelector('.set-list-item-release-date-entry')?.textContent.trim() ?? '',
    );
    const code = e.querySelector('.set-list-item-code')?.textContent.trim() ?? '';
    const name = e.querySelector('.set-list-item-name')?.textContent.trim();
    return d && `${code}|${d[3]}-${String(m[d[1]]).padStart(2, '0')}-${d[2]}|${name}`;
  })
  .filter(Boolean)
  .join('\n');
```
