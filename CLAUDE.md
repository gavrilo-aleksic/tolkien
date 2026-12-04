# CLAUDE.md — Pravila i Smernice za Razvoj Projekta

Ovaj dokument služi kao vodič za rad na projektu **Silmarilion Indeks** (interaktivni indeks, biografije i rodoslov likova iz Tolkinovih dela: *Silmarilion*, *Deca Hurinova*, *Nedovršene priče*).

---

## 1. Tehnološki Stek i Ograničenja

- **Frontend**: Isključivo **Vanilla HTML5, CSS3 i moderni JavaScript (ES6+)**.
- **Biblioteke**: **ZABRANJENO** korišćenje eksternih biblioteka, frejmvorka ili bundlera (bez React-a, Vue-a, jQuery-ja, Tailwind-a, Webpack-a itd.).
- **Arhitektura**: Čista statička web aplikacija prilagođena za rad preko `live-server`-a i za direktan hosting na **GitHub Pages**.
- **Baze podataka**: Statički JSON fajlovi u folderu `db/`:
  - `db/characters.json` — Glavna baza likova (duplikat `silmarillion_characters.json` je trajno obrisan).
  - `db/races.json` — Zasebna baza za rase, narode i redove bića (Sivi Vilovnjaci / Sindari, Noldori, Edajni, Majari, Valari, Enti, Hobiti itd.).
  - `db/locations.json` — Zasebna baza geografskih pojmova (kako `characters.json` ne bi postao preglomazan).
  - `db/family_trees.json` — Zasebna baza porodičnih stabala i rodoslova sa uvezanim `char_id` referencama.
  - `db/items.json` — Zasebna baza za predmete, oružja i relikvije (Silmarili, Prstenovi Moći, Narsil, Nauglamir...).
  - `db/maps.json` — Katalog istorijskih mapa sa putanjama do slika i metapodacima.
- **Podela zaduženja (STRIKTNO PRAVILO)**:
  - **Claude model (Programer)**: Održava, refaktoriše i programira isključivo frontend kod (`index.html`, `style.css`, `app.js`). **STROGO ZABRANJENO: Claude model NIKADA ne sme da menja, prepisuje, dopunjuje, briše niti kreira bilo koji `.json` fajl u folderu `db/` (sadašnji i budući).** Ove fajlove Claude sme samo da čita, a frontend ih učitava preko `fetch()`.
  - **Asistent**: Isključivo kreira, proširuje i održava sadržaj u JSON bazama podataka u folderu `db/`. Ne menja frontend kod nakon inicijalnog podešavanja.

---

## 2. SOLID i DRY Principi (JavaScript Arhitektura)

Fajl `app.js` mora ostati modularan, sažet i strogo organizovan po odgovornostima:

1. **`StorageService` (SRP)**:
   - Upravlja `localStorage` kešom istorije pregledanih karaktera (`tolkien_character_history`).
   - Čuva do 8 najskorijih unosa, sprečava duplikate i pomera poslednje pregledanog na vrh.
2. **`TextParser` (SRP & DRY)**:
   - Parsira format linkova u opisima: `(PRIKAZANI_TEKST)[ID_ENTITETA]` u interaktivne HTML dugmiće.
   - Normalizuje tekst za pretragu (uklanjanje kvačica `č, ć, š, ž, đ` i dijakritika).
   - Sanitizuje HTML (`escapeHTML`).
3. **`CharacterRepository` (SRP & DIP)**:
   - Učitava `characters.json` preko `fetch()`.
   - Indeksira entitete u `Map` po `id` za pristup u $O(1)$ vremenu.
   - Sadrži logiku filtriranja po rasama i pretrage (ime, izvorno ime, alijasi).
4. **`Router` (SRP)**:
   - Sinhronizuje stanje sa `URLSearchParams` (`?char=<id>&inspect=<id>`).
   - Osluškuje `window.addEventListener('popstate')` kako bi podržao Back/Forward dugmad u browseru.
   - Klik na link unutar desnog panela otvara novi profil, a pritiskom na Back korisnik se vraća na prethodnog glavnog lika sa **otvorenim istim desnim panelom**.
5. **`View` (SRP)**:
   - Zadužen isključivo za manipulaciju DOM-om (glavna kartica, desni slide-over panel, rodbinska traka, istorija pregleda).
6. **`TolkienApp` (Controller)**:
   - Povezuje servise, orkestrira tok podataka i vezuje event listenere putem **Event Delegation** obrasca.

> **ZABRANJENO U KODU:**
> - Nemoj dodavati hardkodovane rezervne baze (`EMBEDDED_CHARACTERS`) u JS fajl. Podaci se učitavaju isključivo iz `characters.json`.
> - Nemoj kreirati statičke objekte poput `UPCOMING_ENTITIES`. Ako ID entiteta još uvek ne postoji u bazi, koristi fallback generator naslova iz samog ID-ja (`TextParser.formatIdToTitle`).
> - Nemoj praviti glomazne regex rečnike za prepoznavanje imena u tekstu. Svi linkovi se eksplicitno definišu u JSON-u.

---

## 3. UI/UX Zahtevi

- **Mobilna optimizacija**:
  - Prikaz mora biti potpuno prilagođen mobilnim telefonima (touch targets $\ge 44\text{px}$).
  - Vertikalni prostor je kritičan: **izbegavati potrebu za skrolovanjem** da bi se pročitao opis lika.
- **Kompaktna polja**:
  - Rodbina (`Otac`, `Majka`, `Supružnik`, `Deca`) prikazuje se u kompaktnoj horizontalnoj traci (`.compact-family-bar`). Polja koja su `null` se sakrivaju.
  - Alijasi se prikazuju u jednom inline redu sa malim bedževima.
- **Pretraga umesto beskonačnih listi**:
  - Nema beskonačnog skrolovanja svih 300+ unosa.
  - Pretraga prikazuje do najviše 8 najrelevantnijih rezultata u instant padajućem meniju.
- **Desni panel (Slide-over drawer)**:
  - Klik na bilo koji entitet u opisu `(tekst)[id]` ili rođaka u traci otvara desni panel sa brzim uvidom.
  - Panel ima dugme `Otvori kao glavni profil →` koje promoviše taj lik u glavni prikaz.

---

## 4. Format i Konvencije JSON Baze (`characters.json`)

Svaki karakter u `characters.json` mora strogo poštovati sledeću strukturu:

```json
{
  "id": "jedinstveni_string_id",
  "name": "Ime prilagođeno srpskom jeziku",
  "name_original": "Izvorno vilenjačko / englesko ime",
  "aliases": ["Druga imena", "Titule"],
  "race": "Vala | Pali Vala | Maja | Pali Maja | Vilovnjak (Vanjar/Noldor/Sindar/Teleri) | Čovek (...)",
  "house": "Pripadnost redu ili vladarskoj kući (ili null)",
  "gender": "muški | ženski | vanvremenski",
  "father": "id_oca_ili_null",
  "mother": "id_majke_ili_null",
  "spouse": "id_supruznika_ili_null",
  "children": ["id_deteta_1", "id_deteta_2"],
  "description": "Najviše 7-10 rečenica sa sažetom biografijom i ulogom u predanju.",
  "warnings": [
    "Opciona napomena o kanonskim neslaganjima, alternativnim rodoslovima ili nejasnoćama između Silmariliona i Nedovršenih priča"
  ]
}
```

### Jezička i terminološka pravila za bazu:
1. **Vilovnjaci**: Uvek koristiti termin **„Vilovnjak” / „Vilovnjaci” / „vilovnjački”** (nikada „Vilenjak”).
2. **Valari i Majari**: Stroga distinkcija — u polju `race` koristiti `"Vala"` ili `"Maja"` (za Melkora i Saurona `"Pali Vala"`, odnosno `"Pali Maja"`). Ne mešati ih pod opšti termin „Ainur”.
3. **Linkovanje u opisu**: Koristiti sintaksu `(PRIKAZANI_TEKST)[ID_LINKA]`.
   - Primer: `...i zakoniti vladar čitave (Arde)[arda]. On je (Iluvatarov)[eru_iluvatar] najdraži stvor i (Melkorov)[melkor] brat...`
   - Prikazani tekst može biti u bilo kom padežu, dok ID uvek pokazuje na tačan `id` iz baze.
4. **Polje `warnings` (opciono)**: Koristi se isključivo kada postoje kanonske dileme ili varijacije među Tolkinovim tekstovima (npr. rodoslov Gil-galada, Orodret kao brat ili sin Angroda, sudbina Amroda u Losgaru itd.). Frontend može prikazati ovu diskretnu napomenu ako polje postoji.

---

## 5. Format i Konvencije za Lokacije (`locations.json`)

Geografski pojmovi se čuvaju u zasebnom fajlu `locations.json` i prate sledeću strukturu:

```json
{
  "id": "jedinstveni_string_id",
  "name": "Ime prilagođeno srpskom jeziku",
  "name_original": "Izvorno vilenjačko / englesko ime",
  "aliases": ["Druga imena"],
  "type": "Kraljevstvo | Grad | Tvrđava | Reka | Planina | Šuma | Ostrvo | Regija",
  "region": "Belerijand | Aman | Numenor | Srednja zemlja",
  "rulers": ["id_vladara_1", "id_vladara_2"],
  "notable_inhabitants": ["id_stanovnika_1", "id_stanovnika_2"],
  "description": "Opis lokacije, značaj i istorijski događaji sa sintaksom (TEKST)[ID_ENTITETA].",
  "warnings": [
    "Opciona napomena o promeni imena, geografskim nedoumicama ili varijacijama u mapama"
  ]
}
```

---

## 6. Format i Konvencije za Rase i Narode (`races.json`)

Pojmovi koji se odnose na rase, narode, redove bića i vilovnjačke podele (npr. Sivi Vilovnjaci / Sindari, Noldori, Edajni, Majari, Valari, Enti, Hobiti...) čuvaju se u zasebnom fajlu `races.json`:

```json
{
  "id": "jedinstveni_string_id",
  "name": "Ime rase / naroda na srpskom (npr. Sivi Vilovnjaci)",
  "name_original": "Izvorno ime (npr. Sindar)",
  "aliases": ["Druga imena", "Sinonimi", "Nazivi na drugim jezicima"],
  "description": "Opis rase, poreklo, jezik i uloga u predanju sa sintaksom (TEKST)[ID_ENTITETA].",
  "warnings": [
    "Opciona napomena o varijacijama ili terminološkim nedoumicama"
  ]
}
```

---

## 7. Format i Konvencije za Porodična Stabla (`family_trees.json`)

Stabla rodoslova (Kuća Finveova, Kuća Hadorova, Kuća Beorova, Loza Tingolova, Loza Kraljeva Dúnedaina, Kuća Eorlova, Namesnici Gondora, Durinov narod...) čuvaju se u `db/family_trees.json`. Svaki čvor obavezno sadrži `char_id` (koji tačno odgovara `id`-ju iz `db/characters.json`), što omogućava frontend-u da svako ime renderuje kao interaktivni link koji vodi na profil tog karaktera.

Struktura:
```json
{
  "id": "kuca_finveova",
  "name": "Kuća Finveova (Kraljevska loza Noldora)",
  "name_original": "House of Finwë",
  "description": "Rodoslov Uzvišenih kraljeva Noldora...",
  "root": {
    "char_id": "finve",
    "name": "Finve",
    "title": "Prvi Uzvišeni Kralj Noldora",
    "spouses": [
      {
        "spouse_id": "mirijela",
        "name": "Mirijela Serinde",
        "children": [
          {
            "char_id": "feanor",
            "name": "Feanor",
            "title": "Tvorac Silmarila",
            "spouse_id": "nerdanela",
            "spouse_name": "Nerdanela Mudra",
            "children": [ ... ]
          }
        ]
      }
    ]
  },
  "branches": [ ... ]
}
```

---

## 8. Format i Konvencije za Predmete i Relikvije (`items.json`)

Pojmovi koji se odnose na artefakte, oružja, dragulje i relikvije (npr. Silmarili, Jedinstveni Prsten, Tri Vilovnjačka Prstena, Narsil, Angrist, Barahirov prsten, Nauglamir, Zmajevi šlem Dor-lomina, Palantiri...) čuvaju se u `db/items.json`:

```json
{
  "id": "jedinstveni_string_id",
  "name": "Ime predmeta na srpskom (npr. Silmarili)",
  "name_original": "Izvorno ime (npr. Silmarils)",
  "aliases": ["Druga imena", "Titule"],
  "type": "Dragulj | Prsten | Mač | Oružje | Ogrlica | Oklop | Relikvija | Knjiga",
  "maker": "id_tvorca_ili_null",
  "notable_owners": ["id_vlasnika_1", "id_vlasnika_2"],
  "description": "Opis predmeta, poreklo, moć i istorijski događaji sa sintaksom (TEKST)[ID_ENTITETA].",
  "warnings": [
    "Opciona napomena o varijacijama ili kanonskim nedoumicama"
  ]
}
```

> **VAŽNA NAPOMENA ZA CLAUDE:** Claude model **NE SME** da menja niti kreira sadržaj ovog fajla (`db/items.json`). Tvoj programerski zadatak je isključivo da u `app.js` dodaš `{ url: './db/items.json', type: 'item' }` u `DATA_SOURCES` i prilagodiš frontend (`app.js`, `index.html`) tako da učitava i prikazuje predmete sa oznakom ⚔️ Predmet.

---

## 9. Format i Konvencije za Mape (`maps.json`)

Katalog dostupnih istorijskih mapa čuva se u `db/maps.json`:

```json
{
  "id": "map_beleriand",
  "name": "Belerijand i Severne Zemlje",
  "name_original": "Beleriand and the Lands to the North",
  "era": "Prvo doba",
  "image_url": "./assets/maps/beleriand.svg",
  "description": "Zapadne zemlje Srednje zemlje pre Velikog potapanja..."
}
```

Lokacije u `db/locations.json` koriste procentualne koordinate povezane sa mapom (`coordinates: { map_id: "map_beleriand", x: 48.5, y: 38.2 }`).

> **VAŽNA NAPOMENA ZA CLAUDE:** Claude model **NE SME** da menja sadržaj `db/maps.json` niti `db/locations.json`. Tvoj programerski zadatak je isključivo da u `app.js`, `index.html` i `style.css` implementiraš interaktivni pregledač mapa (**Vanilla JS Map Viewer**) sa zumiranjem, prevlačenjem i pinovima prema specifikaciji u `plans/maps.md`.

---

## 10. Pokretanje i Razvoj

```bash
# Pokretanje lokalnog servera:
npx live-server
# ili
python3 -m http.server 8000
```

Otvoriti u pregledaču: `http://localhost:8080` (ili odgovarajući port).

---

## 11. Commit-ovi i Dnevnici Izmena (CHANGELOG)

- **Razdvojeni commit-ovi**: Izmene baze (`db/**`) i izmene koda **nikada** ne idu u isti commit. Ako postoje obe, prvo se commit-uje baza, pa kod.
- **`CHANGELOG.md`**: Dnevnik izmena koda aplikacije. Svaki commit koji menja `*.html`, `*.css`, `*.js`, `manifest.json` ili `assets/` dodaje novu verziju.
- **`CHANGELOG_DB.md`**: Dnevnik izmena rečnika. Svaki commit koji menja `db/**` dodaje novu verziju sa linkovima `(Ime)[id]` ka novim i izmenjenim unosima.
- **Format** (strogo, aplikacija ga parsira i prikazuje na dugmetu „📜 Izmene”):
  ```markdown
  ## [1.3.0] - 2026-12-04
  - Kratka rečenica o izmeni.
  ```
  Najnovija verzija je na vrhu. Samo `- ` stavke, bez podnaslova i ugnježdenih lista.
- **Verzionisanje koda**: MAJOR = velika prerada, MINOR = nova funkcija, PATCH = ispravka.
- **Verzionisanje rečnika**: MAJOR = nova baza ili promena šeme, MINOR = novi unosi, PATCH = samo ispravke postojećih.
- **Provera**: Git hook `.githooks/pre-commit` odbija commit koji meša grupe ili nema novi unos u odgovarajućem CHANGELOG-u. Aktivacija (jednom po klonu): `git config core.hooksPath .githooks`.
- **Claude**: Za commit i push koristi skill `commit-push`.
