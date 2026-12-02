# CLAUDE.md — Pravila i Smernice za Razvoj Projekta

Ovaj dokument služi kao vodič za rad na projektu **Silmarilion Indeks** (interaktivni indeks, biografije i rodoslov likova iz Tolkinovih dela: *Silmarilion*, *Deca Hurinova*, *Nedovršene priče*).

---

## 1. Tehnološki Stek i Ograničenja

- **Frontend**: Isključivo **Vanilla HTML5, CSS3 i moderni JavaScript (ES6+)**.
- **Biblioteke**: **ZABRANJENO** korišćenje eksternih biblioteka, frejmvorka ili bundlera (bez React-a, Vue-a, jQuery-ja, Tailwind-a, Webpack-a itd.).
- **Arhitektura**: Čista statička web aplikacija prilagođena za rad preko `live-server`-a i za direktan hosting na **GitHub Pages**.
- **Baze podataka**: Isključivo dva statička JSON fajla:
  - `characters.json` — Glavna i jedina baza likova (duplikat `silmarillion_characters.json` je trajno obrisan).
  - `locations.json` — Zasebna baza geografskih pojmova (kako `characters.json` ne bi postao preglomazan).
- **Podela zaduženja**:
  - **Claude model**: Održava, refaktoriše i programira frontend kod (`index.html`, `style.css`, `app.js`). Ne menja JSON bazu ručno.
  - **Asistent**: Isključivo kreira, proširuje i ažurira JSON baze podataka (`characters.json`, `locations.json`...). Ne menja frontend kod nakon ovog podešavanja.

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
  - Klik na bilo koji link ili rođaka **unutar** panela zatvara panel i otvara taj lik kao glavni profil (ne otvara novi panel).
- **Prethodni / Sledeći**:
  - Na dnu kartice, ispod opisa, dugmad `← Prethodni` i `Sledeći →` vode na prethodni/sledeći unos po redosledu u `characters.json`.
  - Na prvom unosu `Prethodni` je onemogućen, na poslednjem `Sledeći` (bez kružnog prelaza).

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

## 6. Pokretanje i Razvoj

```bash
# Pokretanje lokalnog servera:
npx live-server
# ili
python3 -m http.server 8000
```

Otvoriti u pregledaču: `http://localhost:8080` (ili odgovarajući port).
