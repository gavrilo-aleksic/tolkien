---
name: novi-unos
description: Dodavanje novog ili izmena postojećeg entiteta (lik, rasa, lokacija, predmet) u baze projekta Tolkin Indeks (db/*.json). Koristi pre svakog upisa u bazu, čak i za male ispravke.
---

# Novi unos ili izmena unosa

Bazu NIKADA ne menjaš ručno i ne čitaš ceo JSON fajl. Čitaš preko `tools/query.mjs`, a upisuješ preko `tools/add.mjs`. Skript sam pravi recipročne veze, proverava duplikate, pokreće validator i poništava izmene ako validacija padne.

Sve komande pokreći iz korena projekta: `/Users/gavriloaleksic/Documents/dev/tolkien/`.

## Koraci

### 1. Proveri da li entitet već postoji

```bash
node tools/query.mjs search "Turin"
node tools/query.mjs search "Túrin Turambar"
```

Pretraži i po srpskom i po izvornom imenu. Isti entitet može postojati pod drugom transkripcijom ili kao alijas.

- **Postoji?** Idi na korak 2 i menjaj ga preko `--update` ili `replace` (korak 4).
- **Ne postoji?** Pravi novi unos.

### 2. Pročitaj sve što ćeš menjati

```bash
node tools/query.mjs get turin hurin morvena
```

Pročitaj entitet i sve likove sa kojima ga povezuješ. Proveri da li roditelj ili supružnik već ima drugog supružnika ili drugu decu.

- **Treba ti izlaz za skript?** Dodaj `--json`: dobijaš čist JSON niz, bez komentara. Nikada ne piši sopstveni parser za izlaz alata.

### 3. Pronađi ID-jeve za linkove

Za svaki entitet koji pominješ u opisu ili u poljima veza pokreni `search` i uzmi tačan `id`. Nikada ne pogađaj ID.

- **ID ne postoji?** Link je dozvoljen samo ako taj entitet treba kasnije napraviti. Navedi ga u odgovoru kao predlog.
- **Kako se piše ime koje nema svoj unos** (reka, bitka, sporedni lik)? Proveri kako je već napisano u drugim opisima i koristi isti oblik:

```bash
node tools/query.mjs text "Baranduin"
```

- **Lokacija ide na mapu?** Pogledaj gde su susedne lokacije i postavi pin u odnosu na njih:

```bash
node tools/query.mjs coords map_middle_earth
```

Ako ni približno ne znaš gde lokacija leži, izostavi `coordinates` i javi to korisniku.

### 4. Napiši unos i predaj ga skriptu

```bash
node tools/add.mjs characters <<'EOF'
{
  "id": "bergil",
  "name": "Bergil",
  "name_original": "Bergil",
  "aliases": [],
  "race": "Čovek (Gondorac)",
  "house": null,
  "gender": "muški",
  "father": "beregond",
  "mother": null,
  "spouse": null,
  "children": [],
  "description": "Sin (Beregonda)[beregond], stražara Citadele u (Minas Tiritu)[minas_tirit]..."
}
EOF
```

- Prvi argument je baza: `characters`, `races`, `locations` ili `items`.
- Uvek koristi `<<'EOF'` sa navodnicima, da ljuska ne bi menjala tekst.
- Ovde skript sam dodaje `bergil` u `children` kod `beregond`.
- Više unosa odjednom šalji kao JSON niz `[ {...}, {...} ]`.
- Za proveru bez upisa dodaj `--dry-run`.
- **Redosled:** prvo dodaj nove unose, pa tek onda menjaj postojeće unose da linkuju ka njima.

**Izmena polja postojećeg unosa:** koristi `--update` i pošalji `id` i samo polja koja menjaš. Bazu ne navodiš, skript je sam pronađe po `id`-ju, pa u istom pozivu možeš menjati likove i lokacije. Poslato polje ZAMENJUJE staro, pa nizove (`aliases`, `children`, `rulers`...) šalji kompletne: stare vrednosti plus nove.

```bash
node tools/add.mjs --update <<'EOF'
[
  { "id": "gondolin", "rulers": ["turgon", "novi_vladar"] },
  { "id": "arvedui", "aliases": ["Poslednji kralj", "Poslednji kralj Artedaina"] }
]
EOF
```

**Lik ima više supružnika:** `spouse` je niz id-jeva, redom kojim su brakovi sklopljeni. Za jednog supružnika ostaje običan string. Skript upisuje lik kod supružnika samo ako taj supružnik još nema nijednog; ako već ima drugog, prijavi `⚠ konflikt`, pa njegov `spouse` pošalji kao niz preko `--update`.

```bash
node tools/add.mjs --update <<'EOF'
[
  { "id": "finve", "spouse": ["mirijela", "indis"] }
]
EOF
```

**Dodavanje linka ili male ispravke u tekstu:** koristi `replace`. Ne šalji ceo opis preko `--update`, jer tako lako promeniš i ostatak teksta. Svaka zamena mora tačno jednom da se pojavi u polju; ako se pojavljuje više puta, proširi `old` okolnim rečima.

```bash
node tools/add.mjs replace <<'EOF'
[
  { "id": "angmar", "old": "do pada Fornosta", "new": "do pada (Fornosta)[fornost]" },
  { "id": "arnor", "old": "Artedain, Kardolan i Rudaur", "new": "(Artedain)[artedain], (Kardolan)[kardolan] i (Rudaur)[rudaur]" }
]
EOF
```

`field` je podrazumevano `description`; za drugo tekstualno polje dodaj npr. `"field": "name"`.

**Skript prijavi poklapanje imena?** Ako je to isti entitet, koristi `--update`. Ako je samo isto ime (različiti likovi), ponovi sa `--force`.

### 5. Pročitaj izlaz skripta

| Oznaka | Značenje | Šta radiš |
| --- | --- | --- |
| `+` / `~` | Dodato / izmenjeno | Ništa. |
| `↔` | Skript je sam ažurirao recipročnu vezu | Navedi u odgovoru. |
| `⚠ konflikt` | Veza nije postavljena jer već postoji druga vrednost | Proveri u kanonu; po potrebi dodaj napomenu u `warnings` i javi korisniku. |
| `⚠` (upozorenje) | ID još ne postoji u bazama | Navedi u odgovoru kao predlog za novi unos. |
| `ℹ` | Broj rečenica i znakova opisa | Ništa, dužina je u redu. |
| `⚠ dužina` | Opis je kraći ili duži od preporuke | Dopuni ili skrati opis i pokreni ponovo. Postojeće opise nikada ne skraćuj. |
| `✖` | Greška, NIŠTA nije upisano | Ispravi unos i pokreni ponovo. Ne odgovaraj korisniku dok greška postoji. |

### 6. Za preimenovanje ili brisanje ID-ja

```bash
node tools/query.mjs refs stari_id
```

Ažuriraj svako navedeno mesto preko `add.mjs replace` (linkovi u tekstu) ili `add.mjs --update` (polja veza). `family_trees.json` menjaj samo uz izričitu dozvolu korisnika.

## Šeme

Polja koja ne pošalješ skript sam popuni (`null` ili `[]`) i složi u ispravan redosled.

**Likovi (`characters`):** id, name, name_original, aliases, race, house, gender, father, mother, spouse, children, description, warnings.
- `race`: tačna rasa, npr. `"Čovek (Gondorac)"`, `"Vilovnjak (Noldor)"`, `"Vala"`, `"Maja"`. Za Melkora i Saurona `"Pali Vala"` i `"Pali Maja"`. Nikada `"Ainur"`.
- `spouse`: id supružnika, niz id-jeva ako ih je više (npr. `["mirijela", "indis"]`), ili `null`.
- `gender`: `"muški"`, `"ženski"` ili `"vanvremenski"`. Skript po njemu odlučuje da li je lik `father` ili `mother` svojoj deci.
- `description`: 7-10 rečenica sa ključnim događajima.

**Lokacije (`locations`):** id, name, name_original, aliases, type, region, rulers, notable_inhabitants, description, warnings, coordinates.
- `type`: Kraljevstvo, Grad, Tvrđava, Reka, Planina, Šuma, Ostrvo, Regija ili Znamenitost.
- `coordinates`: `{ "map_id": "<id iz maps.json>", "x": 0-100, "y": 0-100 }`, ili izostavi ako lokacija nije na mapi. Spisak mapa: `node tools/query.mjs ids maps`.
- `rulers` i `notable_inhabitants` moraju odgovarati opisu: svaki vladar ili stanovnik koji je u opisu **linkovan** je i u nizu, i obrnuto. Ove nizove skript ne usklađuje sam.
- Vladare i ličnosti koji nemaju svoj unos slobodno pominji kao običan tekst, bez linka (npr. „kralj Amlait”). Oni ne idu u nizove. Ne izostavljaj bitne ličnosti iz opisa samo zato što nemaju unos.
- Opis za Kraljevstvo: 8-10 rečenica (oko 1000-1200 znakova), redom: osnivanje → vladari → ključni događaji → pad ili sudbina. Ostali tipovi: 3-5 rečenica. Pri izmeni kraljevstva ne skraćuj postojeći tekst.
- Mapa prikazuje samo prvih 180 znakova opisa, zato prva rečenica sama kaže šta je lokacija i po čemu je poznata.

**Predmeti (`items`):** id, name, name_original, aliases, type, description, maker, notable_owners, warnings.
- `type`: Prsten, Oružje, Mač, Dragulj, Artefakt, Ogrlica, Oklop, Brod, Relikvija, Knjiga ili Predmet.

**Rase (`races`):** id, name, name_original, aliases, description, warnings. Opis je tečan i sažet, sa linkovima ka pripadnicima i srodnim rasama.

## Pravila za tekst

- `id`: samo `a-z`, `0-9` i `_`, jedinstven u svim bazama.
- Link u opisu: `(PRIKAZANI_TEKST)[id]`. Tekst može biti u bilo kom padežu.
- Linkuj samo prvo pominjanje svakog entiteta u jednom opisu.
- Ne linkuj entitet na samog sebe. Bez `((`, `))`, `[[`, `]]`, praznog `()[id]` i uzastopnih `][`.
- Uvek „Vilovnjak” / „Vilovnjaci” / „vilovnjački”, nikada „Vilenjak”.
- Piši ekavicom: „Veštac”, „vek”, „reka”, nikada „Vještac”, „vijek”, „rijeka”.
- Imena bez sopstvenog unosa piši onako kako su već napisana u bazi (`query.mjs text`).
- `warnings` koristi samo za kanonska neslaganja među Tolkinovim tekstovima.
