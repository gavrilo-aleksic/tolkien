# CLAUDE.md — Pravila i Smernice za Razvoj Projekta

Ovaj dokument služi kao vodič za rad na projektu **Silmarilion Indeks** (interaktivni indeks, biografije i rodoslov likova iz Tolkinovih dela: *Silmarilion*, *Deca Hurinova*, *Nedovršene priče*).

---

## 1. Tehnološki Stek i Ograničenja

- **Frontend**: Isključivo **Vanilla HTML5, CSS3 i moderni JavaScript (ES6+)**.
- **Biblioteke**: **ZABRANJENO** korišćenje eksternih biblioteka, frejmvorka ili bundlera (bez React-a, Vue-a, jQuery-ja, Tailwind-a, Webpack-a itd.).
- **Arhitektura**: Čista statička web aplikacija prilagođena za rad preko `live-server`-a i za direktan hosting na **GitHub Pages**.
- **Baza podataka**: Isključivo statički JSON fajl (`characters.json`).
- **⛔ `characters.json` SE NIKADA NE MENJA**: Claude ne sme da menja, preformatira, migrira niti briše `characters.json` — nikada, ni delimično. Bazu uređuje isključivo autor. Ako izmena koda zahteva promenu podataka ili šeme, predloži je korisniku, a kod napiši tako da radi sa postojećim podacima.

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
3. **`EntityRepository` (SRP & DIP)**:
   - Učitava `characters.json` preko `fetch()`.
   - Indeksira entitete u `Map` po `id` za pristup u $O(1)$ vremenu.
   - Pri učitavanju jednom pravi normalizovani indeks pretrage (ime, izvorno ime, alijasi).
   - Rangira rezultate: tačno poklapanje → počinje sa → počinje reč → sadrži.
   - Filtrira po grupi rase: deo polja `race` pre zagrade (`"Vilovnjak (Noldor)"` → `"Vilovnjak"`).
   - Tip entiteta čita iz opcionog polja `type` (`character` | `place` | `group`); podrazumevano `character`.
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
  - Filter dugmad se generišu iz grupa rasa u bazi. Izabran filter bez upita prikazuje likove te grupe.
  - Rezultati su dostupni tastaturom (strelice, Enter, Escape) i imaju ARIA combobox/listbox uloge.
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
  "description": "Najviše 7-10 rečenica sa sažetom biografijom i ulogom u predanju."
}
```

### Jezička i terminološka pravila za bazu:
1. **Vilovnjaci**: Uvek koristiti termin **„Vilovnjak” / „Vilovnjaci” / „vilovnjački”** (nikada „Vilenjak”).
2. **Valari i Majari**: Stroga distinkcija — u polju `race` koristiti `"Vala"` ili `"Maja"` (za Melkora i Saurona `"Pali Vala"`, odnosno `"Pali Maja"`). Ne mešati ih pod opšti termin „Ainur”.
3. **Linkovanje u opisu**: Koristiti sintaksu `(PRIKAZANI_TEKST)[ID_LINKA]`.
   - Primer: `...i zakoniti vladar čitave (Arde)[arda]. On je (Iluvatarov)[eru_iluvatar] najdraži stvor i (Melkorov)[melkor] brat...`
   - Prikazani tekst može biti u bilo kom padežu, dok ID uvek pokazuje na tačan `id` iz baze.

---

## 5. Skaliranje i Hosting

- **Obim baze**: Baza će narasti na više stotina unosa, i to ne samo likova već i **mesta** (npr. `arda`, `valinor`) i drugih entiteta. Kod i struktura podataka moraju to podržati bez prepravki.
- **Hosting**: Aplikacija se hostuje na **GitHub Pages** — nema servera, nema server-side rutiranja ni build koraka.
  - Sve putanje moraju biti relativne (`./characters.json`), jer sajt radi pod podputanjom (`/<repo>/`).
  - Rutiranje ostaje preko query parametara (`?char=...`), jer GitHub Pages ne podržava SPA rewrite pravila.

---

## 6. Pokretanje i Razvoj

```bash
# Pokretanje lokalnog servera:
npx live-server
# ili
python3 -m http.server 8000
```

Otvoriti u pregledaču: `http://localhost:8080` (ili odgovarajući port).

```bash
# Provera baze (samo čita characters.json, nikad ga ne menja):
node tools/validate.mjs characters.json
```

- **Greške** (prekidaju GitHub Action): duplikat `id`, nedostajuća obavezna polja, pogrešni tipovi, nerecipročne veze roditelj ↔ dete.
- **Upozorenja**: linkovi i rodbina koji pokazuju na `id` koji još ne postoji u bazi, i jednostrani supružnici (npr. Finve je imao dve supruge).
