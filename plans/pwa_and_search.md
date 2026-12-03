# Specifikacija za PWA i Unapređenje Pretrage

Ovaj dokument definiše tehničke smernice za programera (Claude model) za implementaciju dve ključne funkcionalnosti:
1. **PWA (Progressive Web App)** za rad offline i instalaciju na telefon („Add to Home Screen”).
2. **Tipske vizuelne oznake (Bedževi)** u rezultatima pretrage (Lik, Mesto, Rasa, Predmet).
3. **Uvezivanje `db/items.json`** u frontend prikaz.

---

## 1. PWA (Progressive Web App) i Rad Offline

### Cilj:
Korisnik aplikaciju otvara na mobilnom telefonu (Safari na iOS-u ili Chrome na Androidu) dok čita knjigu. Aplikacija mora da radi **potpuno offline bez interneta** i da se ponaša kao izvorna aplikacija preko celog ekrana kada se doda na početni ekran.

### 1.1. `manifest.json` (u korenu projekta)
Kreirati `manifest.json` sa sledećom konfiguracijom:
```json
{
  "name": "Silmarilion Indeks",
  "short_name": "Silmarilion",
  "description": "Interaktivni vodič kroz likove, mesta, rase i predmete Tolkinovog legendarijuma",
  "start_url": "./index.html",
  "display": "standalone",
  "orientation": "portrait-primary",
  "background_color": "#0b0f17",
  "theme_color": "#d4af37",
  "icons": [
    {
      "src": "./icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any maskable"
    },
    {
      "src": "./icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any maskable"
    }
  ]
}
```

### 1.2. Meta tagovi u `index.html` (za iOS i Safari)
U `<head>` dodati neophodne Apple i PWA tagove:
```html
<link rel="manifest" href="manifest.json">
<meta name="theme-color" content="#d4af37">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Silmarilion">
<link rel="apple-touch-icon" href="icon-192.png">
```

### 1.3. Servisni radnik (`sw.js`)
Kreirati `sw.js` koji kešira statičke fajlove i baze podataka:
- **Resursi za keširanje**:
  - `index.html`
  - `style.css`
  - `app.js`
  - `quiz.js`
  - `db/characters.json`
  - `db/locations.json`
  - `db/races.json`
  - `db/family_trees.json`
  - `db/items.json`
- **Strategija**: *Stale-While-Revalidate* ili *Cache-First sa Network Fallback-om*.
- **Registracija**: U `app.js` registrovati service worker samo ako je podržan:
  ```javascript
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW registracija nije uspela:', err));
    });
  }
  ```

---

## 2. Jasnije Tipske Oznake u Rezultatima Pretrage

### Problem:
U padajućem meniju pretrage svi rezultati trenutno izgledaju slično, pa korisnik ne može na prvi pogled da razlikuje da li je pronađeni pojam lik, geografsko mesto, rasa ili predmet.

### Rešenje:
U `renderSearchResults` u `app.js` i odgovarajućem CSS-u, svaki rezultat treba da dobije jasnu ikonicu i obojeni bedž prema tipu entiteta:

| Tip entiteta (`type`) | Ikonica | Naziv bedža | Stil bedža (CSS) |
|---|---|---|---|
| `character` | 👤 | Lik | Zlatni (`var(--gold)`) |
| `place` | 📍 | Mesto | Plavi / Cijan (`var(--cyan)`) |
| `race` | 🛡️ | Rasa / Narod | Smaragdni (`var(--emerald)`) |
| `item` | ⚔️ | Predmet | Ljubičasti / Amber (`#c084fc` ili `#fbbf24`) |

### HTML šablon za stavku pretrage:
```html
<div class="search-result-item" data-action="select" data-entity-id="...">
  <div class="result-main">
    <span class="result-name">
      <span class="result-icon">👤</span> {name}
    </span>
    <span class="result-sub">{name_original}</span>
  </div>
  <span class="result-badge badge-{type}">{tip_naziv}</span>
</div>
```

---

## 3. Integracija `db/items.json` na Frontendu

### Izvor podataka:
U `app.js` u `DATA_SOURCES` dodati:
```javascript
const DATA_SOURCES = [
  { url: './db/characters.json', type: 'character' },
  { url: './db/races.json', type: 'race' },
  { url: './db/locations.json', type: 'place' },
  { url: './db/items.json', type: 'item' }
];
```

### Prikaz na kartici predmeta i u desnom panelu:
Kada se otvori predmet (npr. *Silmarili*, *Narsil*, *Jedinstveni Prsten*, *Glamdring*):
- **Oznake**: Prikazati bedž `⚔️ Predmet` i specifični tip (npr. `Dragulj`, `Oružje`, `Prsten`).
- **Tvorac (`creator` ili `maker`)**: Ako postoji, prikazati kao klikabilan link ka tvorcu (npr. *Tvorac: Feanor* ili *Tvorac: Telhar*).
- **Značajni vlasnici (`owners` ili `notable_owners`)**: Prikazati čipove vlasnika sa linkovima (npr. *Vlasnici: Elendil, Isildur, Aragorn*).
- **Opis**: Prikazati opis sa već postojećom `linkify` obradom linkova.
