/**
 * Silmarilion Indeks - Vanilla JavaScript Aplikacija
 * Bez eksternih biblioteka, potpuno prilagođeno za mobilne uređaje i GitHub Pages.
 */

// Stanje aplikacije
let characters = [];
let characterMap = new Map();
let currentFilter = 'all';
let historyStack = [];
let activeResultIndex = -1;

// DOM Elementi
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const filterPills = document.getElementById('filter-pills');
const searchResults = document.getElementById('search-results');
const emptyState = document.getElementById('empty-state');
const characterCard = document.getElementById('character-card');
const quickChipsContainer = document.getElementById('quick-chips');
const closeCardBtn = document.getElementById('close-card-btn');
const backNavBtn = document.getElementById('back-nav-btn');
const historyTrail = document.getElementById('history-trail');

// Card elementi
const charNameEl = document.getElementById('char-name');
const charOriginalNameEl = document.getElementById('char-original-name');
const badgeRaceEl = document.getElementById('badge-race');
const badgeHouseEl = document.getElementById('badge-house');
const badgeGenderEl = document.getElementById('badge-gender');
const charAliasesEl = document.getElementById('char-aliases');
const charAliasesSection = document.getElementById('char-aliases-section');
const charFatherEl = document.getElementById('char-father');
const charMotherEl = document.getElementById('char-mother');
const charSpouseEl = document.getElementById('char-spouse');
const charChildrenEl = document.getElementById('char-children');
const charDescriptionEl = document.getElementById('char-description');

// Pomoćna funkcija za normalizaciju teksta (pretraga bez obzira na dijakritike/velika slova)
function normalizeString(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'dj')
    .replace(/č/g, 'c')
    .replace(/ć/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .trim();
}

// Inicijalizacija i učitavanje podataka
async function initApp() {
  try {
    const response = await fetch('./characters.json');
    if (!response.ok) {
      throw new Error(`HTTP greška: ${response.status}`);
    }
    characters = await response.json();
  } catch (error) {
    console.warn('Učitavanje preko fetch() nije uspelo (moguće otvaranje preko file:// protokola). Pokušavam fallback...', error);
    // Ako se fajl pokreće direktno duplim klikom sa diska (file://), fetch može biti blokiran
    try {
      const fallback = await fetch('./silmarillion_characters.json');
      characters = await fallback.json();
    } catch (e) {
      console.error('Nije moguće učitati JSON:', e);
    }
  }

  // Izgradi Mapu po ID-ju za instant pristup O(1)
  characters.forEach(char => {
    characterMap.set(char.id, char);
  });

  setupEventListeners();
  renderQuickChips();

  // Proveri da li postoji URL hash (npr. #tingol ili #manwe)
  const hashId = window.location.hash.replace('#', '');
  if (hashId && characterMap.has(hashId)) {
    showCharacter(hashId, false);
  }
}

// Brzi predlozi na početnom ekranu
function renderQuickChips() {
  const suggestedIds = ['manwe', 'ulmo', 'tingol', 'melijana', 'mairon_sauron', 'finve', 'tulkas'];
  quickChipsContainer.innerHTML = '';

  suggestedIds.forEach(id => {
    const char = characterMap.get(id);
    if (char) {
      const btn = document.createElement('button');
      btn.className = 'chip-btn';
      btn.textContent = char.name;
      btn.addEventListener('click', () => {
        showCharacter(char.id);
      });
      quickChipsContainer.appendChild(btn);
    }
  });
}

// Podešavanje Event Listenera
function setupEventListeners() {
  // Pretraga unos
  searchInput.addEventListener('input', handleSearchInput);
  searchInput.addEventListener('keydown', handleSearchKeydown);

  // Očisti pretragu
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearSearchBtn.hidden = true;
    searchResults.hidden = true;
    searchInput.focus();
  });

  // Filter dugmad
  filterPills.addEventListener('click', (e) => {
    const pill = e.target.closest('.pill');
    if (!pill) return;

    document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    currentFilter = pill.dataset.filter;

    // Ponovo osveži pretragu ako ima unosa
    if (searchInput.value.trim().length > 0) {
      performSearch(searchInput.value.trim());
    }
  });

  // Zatvaranje kartice lika
  closeCardBtn.addEventListener('click', () => {
    characterCard.hidden = true;
    emptyState.hidden = false;
    historyStack = [];
    updateHistoryUI();
    window.location.hash = '';
  });

  // Dugme nazad u istoriji pregleda
  backNavBtn.addEventListener('click', () => {
    if (historyStack.length > 1) {
      historyStack.pop(); // Ukloni trenutnog
      const previousId = historyStack[historyStack.length - 1];
      showCharacter(previousId, false);
    }
  });

  // Klik van padajuće pretrage zatvara rezultate
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-section')) {
      searchResults.hidden = true;
    }
  });

  // Reagovanje na promenu browser History / Hash
  window.addEventListener('hashchange', () => {
    const hashId = window.location.hash.replace('#', '');
    if (hashId && characterMap.has(hashId)) {
      showCharacter(hashId, false);
    } else if (!hashId) {
      characterCard.hidden = true;
      emptyState.hidden = false;
    }
  });
}

// Logika pretrage
function handleSearchInput(e) {
  const query = e.target.value.trim();
  clearSearchBtn.hidden = query.length === 0;

  if (query.length === 0) {
    searchResults.hidden = true;
    activeResultIndex = -1;
    return;
  }

  performSearch(query);
}

function performSearch(query) {
  const normalizedQuery = normalizeString(query);

  let matches = characters.filter(char => {
    // Provera filtera kategorije
    if (currentFilter !== 'all') {
      if (!char.race.toLowerCase().includes(currentFilter.toLowerCase())) {
        return false;
      }
    }

    // Provera imena
    if (normalizeString(char.name).includes(normalizedQuery)) return true;
    if (normalizeString(char.name_original).includes(normalizedQuery)) return true;

    // Provera alijasa
    if (char.aliases && char.aliases.some(alias => normalizeString(alias).includes(normalizedQuery))) {
      return true;
    }

    return false;
  });

  // Ograniči na najviše 8 rezultata da nema skrolovanja
  const topMatches = matches.slice(0, 8);
  renderSearchResults(topMatches);
}

function renderSearchResults(results) {
  activeResultIndex = -1;
  searchResults.innerHTML = '';

  if (results.length === 0) {
    searchResults.innerHTML = '<div class="no-results-msg">Nema pronađenih likova za uneti pojam.</div>';
    searchResults.hidden = false;
    return;
  }

  results.forEach((char, index) => {
    const item = document.createElement('div');
    item.className = 'search-result-item';
    item.dataset.id = char.id;
    item.dataset.index = index;

    item.innerHTML = `
      <div class="result-main">
        <span class="result-name">${char.name}</span>
        <span class="result-sub">${char.name_original}</span>
      </div>
      <span class="result-badge">${char.race}</span>
    `;

    item.addEventListener('click', () => {
      showCharacter(char.id);
      searchResults.hidden = true;
      searchInput.value = '';
      clearSearchBtn.hidden = true;
    });

    searchResults.appendChild(item);
  });

  searchResults.hidden = false;
}

// Navigacija strelicama kroz pretragu
function handleSearchKeydown(e) {
  const items = searchResults.querySelectorAll('.search-result-item');
  if (items.length === 0 || searchResults.hidden) {
    if (e.key === 'Enter' && searchInput.value.trim().length > 0) {
      // Ako pritisne enter i nema menija, probaj prvi direktan pogodak
      const query = normalizeString(searchInput.value.trim());
      const exact = characters.find(c => normalizeString(c.name) === query || normalizeString(c.name_original) === query);
      if (exact) {
        showCharacter(exact.id);
        searchResults.hidden = true;
      }
    }
    return;
  }

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeResultIndex = (activeResultIndex + 1) % items.length;
    highlightResultItem(items);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeResultIndex = (activeResultIndex - 1 + items.length) % items.length;
    highlightResultItem(items);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (activeResultIndex >= 0 && activeResultIndex < items.length) {
      items[activeResultIndex].click();
    } else if (items.length > 0) {
      items[0].click();
    }
  } else if (e.key === 'Escape') {
    searchResults.hidden = true;
  }
}

function highlightResultItem(items) {
  items.forEach((item, idx) => {
    if (idx === activeResultIndex) {
      item.classList.add('highlighted');
      item.scrollIntoView({ block: 'nearest' });
    } else {
      item.classList.remove('highlighted');
    }
  });
}

// Prikaz detalja karaktera
function showCharacter(charId, pushToHistory = true) {
  const char = characterMap.get(charId);
  if (!char) return;

  // Istorija kretanja
  if (pushToHistory) {
    if (historyStack[historyStack.length - 1] !== charId) {
      historyStack.push(charId);
    }
  } else if (historyStack.length === 0) {
    historyStack.push(charId);
  }
  updateHistoryUI();

  // Ažuriraj URL hash za direktne linkove i deljenje
  window.location.hash = char.id;

  // Imena
  charNameEl.textContent = char.name;
  charOriginalNameEl.textContent = char.name_original || '';

  // Oznake
  badgeRaceEl.textContent = char.race || 'Nepoznato';
  badgeRaceEl.className = 'badge badge-race ' + getRaceClass(char.race);

  if (char.house) {
    badgeHouseEl.textContent = char.house;
    badgeHouseEl.hidden = false;
  } else {
    badgeHouseEl.hidden = true;
  }

  badgeGenderEl.textContent = char.gender || 'nepoznato';

  // Alijasi
  if (char.aliases && char.aliases.length > 0) {
    charAliasesEl.innerHTML = char.aliases
      .map(alias => `<span class="alias-tag">${alias}</span>`)
      .join('');
    charAliasesSection.hidden = false;
  } else {
    charAliasesSection.hidden = true;
  }

  // Rodbinski linkovi
  renderFamilyNode(charFatherEl, char.father);
  renderFamilyNode(charMotherEl, char.mother);
  renderFamilyNode(charSpouseEl, char.spouse);
  renderChildrenList(charChildrenEl, char.children);

  // Opis
  charDescriptionEl.textContent = char.description || 'Nema dostupnog opisa.';

  // Prikaz kartice
  emptyState.hidden = true;
  characterCard.hidden = false;

  // Fokus i skrolovanje do vrha kartice na mobilnom
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getRaceClass(race) {
  if (!race) return '';
  const r = race.toLowerCase();
  if (r.includes('pali')) return 'pali';
  if (r.includes('vala')) return 'vala';
  if (r.includes('maja')) return 'maja';
  if (r.includes('vilovnjak')) return 'vilovnjak';
  return '';
}

// Prikaz pojedinačnog rođaka (otac/majka/supružnik) sa klikabilnim linkom
function renderFamilyNode(container, relativeId) {
  if (!relativeId) {
    container.innerHTML = '<span style="color: var(--text-muted);">-</span>';
    return;
  }

  const relative = characterMap.get(relativeId);
  if (relative) {
    const btn = document.createElement('button');
    btn.className = 'node-link';
    btn.textContent = relative.name;
    btn.title = `Pogledaj profil: ${relative.name}`;
    btn.addEventListener('click', () => {
      showCharacter(relative.id);
    });
    container.innerHTML = '';
    container.appendChild(btn);
  } else {
    // Lik još uvek nije dodat u bazu (npr. u sledećem paketu unosa)
    const formattedName = formatIdToName(relativeId);
    container.innerHTML = `<span class="node-link-unloaded">${formattedName} <small style="font-size:0.75rem; color:var(--text-muted);">(uskoro)</small></span>`;
  }
}

// Prikaz dece
function renderChildrenList(container, childrenIds) {
  if (!childrenIds || childrenIds.length === 0) {
    container.innerHTML = '<span style="color: var(--text-muted);">-</span>';
    return;
  }

  container.innerHTML = '';
  childrenIds.forEach(childId => {
    const child = characterMap.get(childId);
    if (child) {
      const btn = document.createElement('button');
      btn.className = 'child-chip';
      btn.textContent = child.name;
      btn.addEventListener('click', () => {
        showCharacter(child.id);
      });
      container.appendChild(btn);
    } else {
      const span = document.createElement('span');
      span.className = 'child-chip node-link-unloaded';
      span.innerHTML = `${formatIdToName(childId)} <small style="font-size:0.75rem; color:var(--text-muted);">(uskoro)</small>`;
      container.appendChild(span);
    }
  });
}

// Pomoćna funkcija za formatiranje ID-ja u lepo ime kada lik još nije u bazi
function formatIdToName(id) {
  if (!id) return '';
  const customMap = {
    'lutijena': 'Lutijena (Lúthien)',
    'mirijela': 'Mirijela Serinde (Míriel)',
    'feanor': 'Feanor (Fëanor)',
    'fingolfin': 'Fingolfin',
    'finarfin': 'Finarfin',
    'earvena': 'Earvena (Eärwen)',
    'vaire': 'Vaire Tkalja (Vairë)',
    'vana': 'Vana Večno-mlada (Vána)',
    'nesa': 'Nesa Igračica (Nessa)',
    'earendil': 'Earendil Moreplovac'
  };

  if (customMap[id]) return customMap[id];
  return id.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

// Ažuriranje navigacije / prethodnih poseta
function updateHistoryUI() {
  if (historyStack.length > 1) {
    backNavBtn.hidden = false;
    historyTrail.textContent = `Pregledano likova: ${historyStack.length}`;
  } else {
    backNavBtn.hidden = true;
    historyTrail.textContent = '';
  }
}

// Pokretanje
document.addEventListener('DOMContentLoaded', initApp);
