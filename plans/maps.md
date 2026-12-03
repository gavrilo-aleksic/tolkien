# Specifikacija za Interaktivne Mape i Prikaz Lokacija („Tolkinov Atlas”)

Ovaj dokument definiše tehničke zahteve, strukturu podataka i algoritam za programera (Claude model) za implementaciju interaktivnog pregledača mapa (**Vanilla JS Map Viewer**) sa pinovima lokacija, koordinatama i dvosmernom navigacijom.

---

## 1. Arhitektonska Pravila i Ograničenja

- **Isključivo Vanilla JS, HTML5 i CSS3**: **Zabranjeno** korišćenje eksternih biblioteka (bez Leaflet-a, Mapbox-a, OpenLayers-a, jQuery-ja itd.).
- **Data-Driven pristup**: Sve lokacije i koordinate čitaju se iz `db/locations.json`, a lista dostupnih mapa iz `db/maps.json`.
- **Zabrana menjanja baza**: Claude model **NE SME** da menja JSON fajlove u `db/`, već ih samo učitava preko `fetch()`.
- **100% Offline podrška**: Mape i pinovi moraju raditi lokalno i biti keširani kroz PWA servisni radnik (`sw.js`).
- **Responzivnost**: Viewer mora raditi jednako tečno na desktopu (miš/točkić) i na mobilnom telefonu (touch pan, pinch-to-zoom).

---

## 2. Baza Mapa (`db/maps.json`)

Katalog dostupnih istorijsko-geografskih mapa čuva se u `db/maps.json`:

```json
[
  {
    "id": "map_beleriand",
    "name": "Belerijand i Severne Zemlje",
    "name_original": "Beleriand and the Lands to the North",
    "era": "Prvo doba",
    "image_url": "./assets/maps/beleriand.svg",
    "description": "Zapadne zemlje Srednje zemlje pre Velikog potapanja na kraju Prvog doba. Poprište ratova Noldora, Edajna i Morgota."
  },
  {
    "id": "map_middle_earth",
    "name": "Srednja zemlja",
    "name_original": "West of Middle-earth",
    "era": "Treće doba",
    "image_url": "./assets/maps/middle_earth.svg",
    "description": "Zemlje od Erijadora i Okruga do Rohana, Gondora i Mordora tokom Rata za Prsten i pohoda na Erebor."
  },
  {
    "id": "map_numenor",
    "name": "Ostrvo Numenor",
    "name_original": "The Island of Númenor (Andor)",
    "era": "Drugo doba",
    "image_url": "./assets/maps/numenor.svg",
    "description": "Zvezdasto ostrvo Edajna podignuto iz mora, postojbina kraljeva Dúnedaina pre Potapanja."
  },
  {
    "id": "map_aman",
    "name": "Aman i Neumiruće Zemlje",
    "name_original": "Aman and the Undying Lands",
    "era": "Doba Pre Sunca i Zvezda",
    "image_url": "./assets/maps/aman.svg",
    "description": "Zapadni kontinent, carstvo Valara i prestonica Eldamara pod svetlošću Dva Drveta."
  }
]
```

---

## 3. Sistem Procentualnih Koordinata (`coordinates`)

Za svaku lokaciju u `db/locations.json`, pozicija na odgovarajućoj mapi definisana je preko **procenata ($0\%$ do $100\%$)**:

```json
{
  "id": "gondolin",
  "name": "Gondolin",
  "coordinates": {
    "map_id": "map_beleriand",
    "x": 48.5,
    "y": 38.2
  }
}
```

### Zašto procentualne koordinate?
- **Potpuna responzivnost**: Pin postavljen na `left: 48.5%; top: 38.2%` ostaje tačno na vrhu planine Tumladen bez obzira na veličinu ekrana, zum ili rezoluciju slike.
- **Nema fiksnih piksela**: Nema potrebe za računanjem skaliranja kada se slika smanji na mobilnom ekranu.

---

## 4. Specifikacija za Vanilla JS Map Viewer

### 4.1. DOM Struktura (`.map-view` u `index.html`)

```html
<section id="map-view" class="map-view" hidden>
  <!-- Zaglavlje sa selektorom mape i kontrolama -->
  <div class="map-header">
    <div class="map-select-wrapper">
      <label for="map-selector" class="sr-only">Izaberi mapu</label>
      <select id="map-selector" class="map-selector">
        <option value="beleriand">🗺️ Belerijand (Prvo doba)</option>
        <option value="middle_earth">🗺️ Srednja zemlja (Treće doba)</option>
        <option value="numenor">🗺️ Numenor (Drugo doba)</option>
        <option value="aman">🗺️ Aman i Valinor</option>
      </select>
    </div>
    <div class="map-zoom-controls">
      <button id="zoom-in-btn" class="map-btn" title="Uvećaj" aria-label="Uvećaj">+</button>
      <button id="zoom-reset-btn" class="map-btn" title="Poništi zum" aria-label="Resetuj">1:1</button>
      <button id="zoom-out-btn" class="map-btn" title="Umanji" aria-label="Umanji">&minus;</button>
    </div>
    <button id="close-map-btn" class="close-btn" title="Zatvori mapu">&times;</button>
  </div>

  <!-- Kontejner za viewport -->
  <div id="map-viewport" class="map-viewport">
    <div id="map-canvas" class="map-canvas">
      <img id="map-image" class="map-image" src="" alt="Karta">
      <div id="map-pins-layer" class="map-pins-layer">
        <!-- Dinamički ubačeni pinovi -->
      </div>
    </div>
  </div>

  <!-- Informacioni oblačić (Tooltip/Card) izabranog pina -->
  <div id="map-pin-popover" class="map-pin-popover" hidden>
    <div class="popover-content">
      <h4 id="popover-title" class="popover-title"></h4>
      <p id="popover-desc" class="popover-desc"></p>
      <button id="popover-details-btn" class="popover-btn" type="button">Otvori profil &rarr;</button>
    </div>
    <button id="popover-close-btn" class="popover-close">&times;</button>
  </div>
</section>
```

---

### 4.2. Algoritam za Pan & Zoom (Bez Biblioteka)

Sva transformacija se primenjuje na `.map-canvas` element koristeći CSS:
`transform: translate(${panX}px, ${panY}px) scale(${zoom})`.

1. **Stanje Viewera**:
   - `zoom`: trenutan nivo uveličanja (od $1.0$ do $4.0$, početno $1.0$).
   - `panX`, `panY`: trenutni pomak u pikselima (početno $0, 0$).
   - `isDragging`: logička promenljiva za praćenje prevlačenja.
   - `startX`, `startY`: koordinate miša/prsta na početku klika.

2. **Događaji miša (Desktop)**:
   - `mousedown`: postavi `isDragging = true`, zabeleži `startX = e.clientX - panX`, `startY = e.clientY - panY`.
   - `mousemove`: ako je `isDragging`, izračunaj nove `panX = e.clientX - startX`, `panY = e.clientY - startY`, pozovi `applyTransform()`.
   - `mouseup` / `mouseleave`: postavi `isDragging = false`.
   - `wheel`: presretni `e.deltaY`. Ako je negativan, uvećaj `zoom` za $+0.15$; ako je pozitivan, umanji za $-0.15$ (ograniči na $[1.0, 4.0]$).

3. **Događaji dodira (Mobilni / Touch)**:
   - `touchstart`: za 1 prst započni pan; za 2 prsta izračunaj početnu distancu $\sqrt{\Delta x^2 + \Delta y^2}$ (pinch-to-zoom).
   - `touchmove`: pomeraj poziciju ili prilagođavaj `zoom` prema promeni distance dva prsta.
   - `touchend`: završi gest.

4. **Graničnici (Bounding clamp)**:
   - Sprečiti da korisnik prevuče mapu potpuno van vidljivog ekrana.

---

### 4.3. Renderovanje Pinova (`map-pins-layer`)

Za svaku lokaciju iz `db/locations.json` čiji se `coordinates.map_id` poklapa sa trenutno izabranom mapom:
1. Kreiraj element dugmeta:
   ```html
   <button type="button" class="map-pin" style="left: 48.5%; top: 38.2%;" data-entity-id="gondolin" title="Gondolin">
     <span class="pin-marker"></span>
     <span class="pin-label">Gondolin</span>
   </button>
   ```
2. **CSS stil pina**:
   - Tačka sa zlatnim oreolom (`box-shadow: 0 0 10px var(--gold)`).
   - `transform: translate(-50%, -50%)`: centar tačke stoji tačno na koordinati.
   - Kontrasna oznaka sa imenom koja je čitljiva na tamnoj i svetloj pozadini.

---

### 4.4. Dvosmerna Navigacija (Glavna Kartica $\leftrightarrow$ Mapa)

1. **Iz Kartice / Desnog Panela na Mapu**:
   - Kada korisnik gleda profil neke lokacije (npr. *Gondolin*), u kartici se prikazuje dugme:
     `📍 Prikaži na mapi`.
   - Klik na dugme:
     1. Prebacuje aplikaciju na Map View.
     2. Postavlja selektor na odgovarajuću mapu (`coordinates.map_id`).
     3. Automatski izračunava `panX` i `panY` tako da **centrira viewport tačno na koordinate te lokacije** uz prijatan zoom ($2.0\times$).
     4. Dodaje CSS klasu `.pin-highlighted` koja čini da pin zatreperi zlatnim sjajem.
     5. Otvara popover sa brzim uvidom.

2. **Sa Mape na Profil Lokacije**:
   - Klik na bilo koji pin na mapi otvara popover oblačić.
   - Klik na dugme `Otvori profil →` u popoveru otvara pun profil lokacije u desnom panelu (kroz standardni `?inspect=gondolin` router).

---

## 5. Sledeći Koraci za Implementaciju (Claude)

1. Dodati `db/maps.json` u `app.js` izvore podataka.
2. Implementirati `MapView` klasu sa logikom za zumiranje, prevlačenje i pozicioniranje pinova.
3. Dodati taster `🗺️ Mape` u gornje zaglavlje aplikacije (`header-actions`).
4. Dodati taster `📍 Prikaži na mapi` u karticu lokacije (`character-card` / `side-panel`).
