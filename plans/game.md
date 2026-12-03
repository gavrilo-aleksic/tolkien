# Specifikacija Kviz i Edukativne Igre („Tolkinov Ispit Predanja”)

Ovaj dokument definiše arhitekturu, pravila, modove igre i algoritme za proceduralno generisanje pitanja iz postojećih JSON baza (`db/characters.json`, `db/locations.json`, `db/races.json`, `db/family_trees.json`). 

Namenjen je programeru (Claude modelu) za implementaciju u postojeću Vanilla JS / HTML / CSS arhitekturu.

---

## 1. Arhitektonski Pregled i Zahtevi

- **Tehnologija**: Čist Vanilla JavaScript (ES6+), bez eksternih biblioteka.
- **Izvor podataka**: Podaci se dinamički crpe iz postojećih fajlova u `db/` folderu. Pitanja se **ne pišu ručno**, već se generišu proceduralnim šablonima (Data-Driven Question Generation).
- **Integracija**: Kviz treba da bude dostupan kao zaseban tab / ekran u aplikaciji, ali povezan sa postojećim karticama likova (svaki odgovor i objašnjenje sadrže klikabilan link ka profilu entiteta).
- **Optimizacija**: Interfejs mora biti prilagođen mobilnim telefonima (touch-friendly tasteri visine $\ge 44\text{px}$) i kompaktnog rasporeda bez skrolovanja tokom trajanja pitanja.
- **Perzistencija**: Najbolji rezultati, nizovi tačnih odgovora (*streaks*) i statistika čuvaju se u `localStorage`.

---

## 2. Modovi Igre

### Mod A: „Ispit Predanja” (Klasični Kviz sa 4 Odgovora)
- Runda od **5, 10 ili 15 pitanja**.
- Svako pitanje ima tačno **1 tačan odgovor i 3 pametna distraktora**.
- Nakon klika na opciju, odmah se prikazuje vizuelna potvrda (zeleno za tačno, crveno za netačno) uz kratko objašnjenje i link ka liku/mestu.

### Mod B: „Rodoslovna Slagalica” (Popuni Porodično Stablo)
- Koristi strukturu iz `db/family_trees.json`.
- Prikazuje vizuelni isečak stabla od 3 čvora gde je jedan član zamenjen znakom pitanja `[ ? ]`:
  - Primer: `[ Huor ] + [ Rijana ]  --->  [ ? ]  + [ Idril ]  --->  [ Earendil ]`
- Igrač bira ko nedostaje među 4 ponuđena lika.

### Mod C: „Ko sam ja?” (Igra Eliminacije i Dedukcije)
- Igra nasumično izabere lik i igraču prikazuje 4 progresivna traga jedan po jedan:
  - *Trag 1 (Poreklo - 100 poena)*: Generisan iz pola, rase i vladarske kuće (npr. *„Muškog sam roda, pripadam Vilovnjacima Noldorima iz Kuće Fingolfinove.”*).
  - *Trag 2 (Rodoslov - 70 poena)*: Generisan iz rodbinskih polja (npr. *„Moj otac je Fingolfin, a kći mi je Idril Kelebrindal.”*).
  - *Trag 3 (Geografija - 40 poena)*: Provera u `locations.json` gde je lik vladar ili stanovnik (npr. *„Bio sam vladar skrivenog grada Gondolina.”*).
  - *Trag 4 (Maskirani ključni događaj - 20 poena)*: Rečenica izvučena iz `description` u kojoj su ime i alijasi maskirani oznakom **`[Tajanstveni Lik]`** (npr. *„Kada je pao Gondolin, [Tajanstveni Lik] je poginuo u svojoj kuli odbijajući da napusti grad.”*).
- Igrač pogađa ko je tajanstveni lik; broj osvojenih poena zavisi od toga koliko mu je tragova trebalo.

---

## 3. Algoritam za Proceduralno Generisanje Pitanja

Ključni zahtev je da algoritam proizvodi **smislena, verodostojna i gramatički tačna pitanja**, sa distaktorima koji deluju uverljivo.

### 3.1. Šabloni Pitanja (Question Archetypes)

Algoritam nasumično bira arhetip pitanja, a zatim bira podoban entitet iz `db/characters.json` ili `db/locations.json`:

| Arhetip | Šablon Pitanja | Izvor podatka | Tačan odgovor |
|---|---|---|---|
| **RODITELJ_OTAC** | „Ko je otac lika {name}?” | `entity.father != null` | `repo.get(entity.father).name` |
| **RODITELJ_MAJKA** | „Ko je majka lika {name}?” | `entity.mother != null` | `repo.get(entity.mother).name` |
| **SUPRUŽNIK** | „Ko je bio supružnik lika {name}?” | `entity.spouse != null` | `repo.get(entity.spouse).name` |
| **DETE** | „Ko je od navedenih dete lika {name}?” | `entity.children.length > 0` | Nasumično dete iz `children` |
| **ALIJAS_TITULA** | „Koji lik je nosio titulu ili alijas '{alias}'?” | `entity.aliases.length > 0` | `entity.name` |
| **VLADAR_MESTA** | „Ko je bio vladar lokacije {location.name}?” | `location.rulers.length > 0` | Nasumični vladar iz `rulers` |
| **LOKACIJA_LIKA** | „Kojim mestom ili kraljevstvom je vladao {char.name}?” | `location.rulers.includes(char.id)` | `location.name` |
| **RASA_KUĆA** | „Kojoj rasi ili vladarskoj kući pripada {char.name}?” | `entity.race` / `entity.house` | `entity.house` ili `entity.race` |

---

### 3.2. Algoritam za Selekciju Pametnih Distraktora (Contextual Distractors)

Ako je pitanje: *„Ko je otac Berena?”* (Tačan odgovor: *Barahir*), nasumični distraktori poput *Froda*, *Melkora* ili *Gandalfa* čine pitanje trivijalnim.

Distraktori moraju biti **kontekstualno bliski** tačnom odgovoru po sledećim pravilima filtriranja:

```
Funkcija izaberiDistraktore(tacanOdgovor, entitet, tipPitanja, baza):
  1. Identifikuj ciljne atribute tačnog odgovora:
     - ciljniPol = tacanOdgovor.gender ("muški" ili "ženski")
     - ciljnaRasa = tacanOdgovor.race
     - ciljnaKuca = tacanOdgovor.house
     
  2. Bazen kandidata K:
     - Isključi tačan odgovor: K = svi entiteti gde je id != tacanOdgovor.id
     - Isključi samog ispitivanog entiteta (ako je pitanje o ocu, otac ne može biti sam lik)
     - Filtriraj po rodu: kandidat.gender == ciljniPol (otac uvek mora biti muško, majka žensko)
     
  3. Rangiranje sličnosti (Scoring):
     Za svakog kandidata izračunaj nivo bliskosti:
     - Nivo 3 (Najbolji): isti pol + ista vladarska kuća (npr. Kuća Beorova)
     - Nivo 2: isti pol + ista rasa (npr. Čovek Edajn ili Vilovnjak Noldor)
     - Nivo 1: isti pol + opšti red (npr. bilo koji Čovek ili bilo koji Vilovnjak)
     
  4. Selekcija 3 distraktora:
     - Uzmi nasumično 3 kandidata iz najvišeg dostupnog nivoa.
     - Ako u Nivou 3 nema bar 3 kandidata, dopuni iz Nivoa 2, pa iz Nivoa 1.
     
  5. Fisher-Yates Mešanje:
     - Spoj [tacanOdgovor, distraktor1, distraktor2, distraktor3].
     - Promešaj niz Fisher-Yates algoritmom tako da pozicija tačnog odgovora (0, 1, 2, 3) bude potpuno nepredvidiva.
```

---

### 3.3. Algoritam za Generisanje Tragova u Modu C („Ko sam ja?”)

Za Mod C nije potrebno ručno pisati tragove u bazu. Algoritam procedularno sklapa 4 traga za izabranog lika $L$ koristeći postojeća polja i maskirani tekst:

1. **Trag 1 (Poreklo / Pol / Rod)**:
   - Uzima `gender`, `race` i `house`.
   - Šablon: `"{Pol} sam roda, pripadam rodu {race}"` + (ako postoji kuća: `" iz vladarske kuće {house}"`).
   - *Primer:* *„Muškog sam roda, pripadam Vilovnjacima (Noldorima) iz Kuće Fingolfinove.”*

2. **Trag 2 (Rodoslov / Porodica)**:
   - Ako ima oca/majku: `"{Otac/Majka} mi je {imeRoditelja}"`.
   - Ako ima supružnika: `", a supružnik {imeSupružnika}"`.
   - Ako ima decu: `", dok su mi deca: {imenaDece}"`.
   - *Primer:* *„Otac mi je Fingolfin, a kći mi je Idril Kelebrindal.”*

3. **Trag 3 (Geografske veze)**:
   - Pretražuje se `db/locations.json`:
     - Ako je lik naveden u `rulers`: *„Bio sam vladar ili gospodar mesta: {location.name}.”*
     - Inače, ako je u `notable_inhabitants`: *„Značajan deo života proveo sam na lokaciji: {location.name}.”*
   - *Primer:* *„Bio sam vladar ili gospodar mesta: Gondolin.”*

4. **Trag 4 (Maskirana rečenica iz biografije)**:
   - Razbija se `description` na rečenice (`desc.split(/(?<=[.?!])\s+/)`).
   - Filtriraju se rečenice koje sadrže više od 40 karaktera.
   - Bira se jedna sadržajna rečenica, a zatim se primenjuje **algoritam maskiranja**:
     1. Uklanjaju se linkovi drugih entiteta: `(tekst)[id]` se zamenjuje samo sa `tekst`.
     2. Ako se u tekstu nalazi link na samog lika: `(tekst)[lik.id]` se zamenjuje sa **`[Tajanstveni Lik]`**.
     3. Ime lika (`lik.name`), originalno ime (`lik.name_original`) i svi njegovi alijasi (`lik.aliases`) se case-insensitive zamenjuju oznakom **`[Tajanstveni Lik]`**.
   - *Primer iz opisa Turgona:*  
     *Original:* „Kralj Turgon je podigao skriveni grad u dolini Tumladen opasanoj Okružujućim planinama.”  
     *Maskirano:* *„[Tajanstveni Lik] je podigao skriveni grad u dolini Tumladen opasanoj Okružujućim planinama.”*

Ovakav pristup garantuje da svih 124 lika u bazi imaju automatski spremne i ubedljive zagonetke bez ijednog dodatnog polja u JSON-u.

---

## 4. Težinski Nivoi i Filtriranje po Epohama

Korisnik pre početka kviza može izabrati obim pitanja:

1. **Prvo doba (Silmarilion, Deca Hurinova, Nedovršene priče)**:
   - Pitanja se generišu isključivo nad likovima iz Prvog doba (Valari, Majari, Noldori, Sindari, Edajni, Patuljci Belerijanda).
2. **Treće doba (Hobit i Gospodar Prstenova)**:
   - Pitanja obuhvataju Dúnedaine, Hobite, Rohan, Gondor, Istarske čarobnjake i događaje Rata za Prsten.
3. **Sva Doba (Epski Izazov)**:
   - Celokupna baza ulazi u opticaj.

---

## 5. Sistem Bodovanja i Činovi (Ranks)

Na kraju svake runde, u zavisnosti od procenta tačnosti ($P = \frac{\text{tačni}}{\text{ukupno}} \times 100$), igrač dobija čin koji se beleži u `localStorage`:

| Procenat ($P$) | Titula na srpskom | Opis |
|---|---|---|
| **$0\% - 39\%$** | 🌲 *Putnik kroz Mrku šumu* | Početnik koji se lako izgubi u gustom granju predanja. |
| **$40\% - 69\%$** | 📜 *Gondorski pismonoša* | Poznavalac osnovnih saveza i istorijskih ličnosti. |
| **$70\% - 89\%$** | 📖 *Hroničar Rivendela* | Učenik Elrondovog doma sa dubokim znanjem rodoslova. |
| **$90\% - 100\%$** | 👑 *Majstor Predanja Amana (Pengolodhov naslednik)* | Vrhunski poznavalac najskrivenijih tajni Prvog i Trećeg doba. |

### Statistika u `localStorage`:
Ključ: `tolkien_quiz_stats`
```json
{
  "gamesPlayed": 12,
  "totalCorrect": 94,
  "totalQuestions": 120,
  "highestStreak": 14,
  "bestScorePercent": 100,
  "bestRank": "Majstor Predanja Amana"
}
```

---

## 6. Smernice za Implementaciju (Claude / Frontend)

1. **Jedinstvena odgovornost (SRP)**:
   - Kreirati `QuizEngine` klasu unutar `app.js` (ili zasebnog `quiz.js` ako se odluči za modularizaciju).
   - `QuizEngine` je zadužen samo za generisanje pitanja, validaciju odgovora i statistiku.
   - `QuizView` upravlja prikazom pitanja, tajmerom (opciono) i animacijom dugmića.
2. **Povezanost sa bazom (Deep Linking)**:
   - Svako objašnjenje nakon odgovora mora imati link ka profilu lika:
     *Netačno! Tačan odgovor je [Barahir]. Kliknite da pročitate njegovu biografiju.*
3. **Bezbednost podataka**:
   - `QuizEngine` ne modifikuje baze `characters.json`, `locations.json` ili `family_trees.json`. Koristi ih isključivo u režimu čitanja (`read-only`).
