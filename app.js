/**
 * Silmarilion Indeks - Arhitektura bazirana na SOLID i DRY principima
 * 
 * S: Single Responsibility (Storage, Parser, Repository, Router, View, Controller)
 * O: Open/Closed (Lako proširivo za nove tipove entiteta i metapodatke)
 * L: Liskov Substitution
 * I: Interface Segregation (Jasno razdvojene odgovornosti servisa)
 * D: Dependency Inversion (Controller zavisi od apstrakcija servisa)
 */

(function () {
  'use strict';

  // =========================================================================
  // 1. STORAGE SERVICE (Upravljanje localStorage istorijom pregleda)
  // =========================================================================
  class StorageService {
    constructor(key = 'tolkien_character_history', maxItems = 8) {
      this.key = key;
      this.maxItems = maxItems;
    }

    getHistory() {
      try {
        const raw = localStorage.getItem(this.key);
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        console.warn('Greška pri čitanju localStorage:', e);
        return [];
      }
    }

    add(charId) {
      if (!charId) return;
      try {
        let history = this.getHistory().filter(id => id !== charId);
        history.unshift(charId);
        if (history.length > this.maxItems) {
          history = history.slice(0, this.maxItems);
        }
        localStorage.setItem(this.key, JSON.stringify(history));
      } catch (e) {
        console.warn('Greška pri upisu u localStorage:', e);
      }
    }

    clear() {
      try {
        localStorage.removeItem(this.key);
      } catch (e) {
        console.warn('Greška pri brisanju localStorage:', e);
      }
    }
  }

  // =========================================================================
  // 2. PARSER & FORMATTER SERVICE (Čist tekst, linkovanje i normalizacija)
  // =========================================================================
  class TextParser {
    /**
     * Parsira format (PRIKAZANI_TEKST)[ID_LINKA] u interaktivne HTML dugmiće
     */
    static linkify(text, currentId) {
      if (!text) return '';
      return text.replace(/\(([^)]+)\)\[([^\]]+)\]/g, (match, label, entityId) => {
        if (entityId === currentId) {
          return `<span class="desc-self-ref">${this.escapeHTML(label)}</span>`;
        }
        return `<button type="button" class="desc-entity-link" data-entity-id="${this.escapeHTML(entityId)}" title="Brzi uvid">${this.escapeHTML(label)}</button>`;
      });
    }

    static normalize(str) {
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

    static escapeHTML(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    static formatIdToTitle(id) {
      if (!id) return '';
      return id.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }
  }

  // =========================================================================
  // 3. REPOSITORY (Izvor istine za podatke o likovima)
  // =========================================================================
  class CharacterRepository {
    constructor() {
      this.characters = [];
      this.characterMap = new Map();
    }

    async fetchCharacters(url = './characters.json') {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Neuspešno učitavanje baze: ${response.status}`);
      }
      this.characters = await response.json();
      this.characterMap.clear();
      this.characters.forEach(char => this.characterMap.set(char.id, char));
      return this.characters;
    }

    getById(id) {
      return this.characterMap.get(id) || null;
    }

    getDisplayName(id) {
      const char = this.getById(id);
      return char ? char.name : TextParser.formatIdToTitle(id);
    }

    search(query, raceFilter = 'all', limit = 8) {
      const normQ = TextParser.normalize(query);

      return this.characters
        .filter(char => {
          if (raceFilter !== 'all' && !char.race.toLowerCase().includes(raceFilter.toLowerCase())) {
            return false;
          }
          if (TextParser.normalize(char.name).includes(normQ)) return true;
          if (TextParser.normalize(char.name_original).includes(normQ)) return true;
          if (char.aliases && char.aliases.some(a => TextParser.normalize(a).includes(normQ))) return true;
          return false;
        })
        .slice(0, limit);
    }
  }

  // =========================================================================
  // 4. ROUTER (Sinhronizacija URLSearchParams za Back/Forward istoriju)
  // =========================================================================
  class Router {
    constructor(onRouteChange) {
      this.onRouteChange = onRouteChange;
      window.addEventListener('popstate', () => {
        this.onRouteChange(this.getRoute());
      });
    }

    getRoute() {
      const params = new URLSearchParams(window.location.search);
      let charId = params.get('char');
      const inspectId = params.get('inspect');

      if (!charId && window.location.hash) {
        charId = window.location.hash.replace('#', '');
      }

      return {
        charId: charId || null,
        inspectId: inspectId || null
      };
    }

    navigate(charId, inspectId, pushHistory = true) {
      const params = new URLSearchParams();
      if (charId) params.set('char', charId);
      if (inspectId) params.set('inspect', inspectId);

      const query = params.toString() ? '?' + params.toString() : window.location.pathname;

      if (pushHistory) {
        if (window.location.search !== (params.toString() ? '?' + params.toString() : '')) {
          window.history.pushState({ char: charId, inspect: inspectId }, '', query);
        }
      } else {
        window.history.replaceState({ char: charId, inspect: inspectId }, '', query);
      }

      this.onRouteChange({ charId, inspectId });
    }
  }

  // =========================================================================
  // 5. VIEW (Upravljanje DOM-om i prikazom)
  // =========================================================================
  class View {
    constructor() {
      this.dom = {
        searchInput: document.getElementById('search-input'),
        clearSearchBtn: document.getElementById('clear-search-btn'),
        filterPills: document.getElementById('filter-pills'),
        searchResults: document.getElementById('search-results'),
        emptyState: document.getElementById('empty-state'),
        quickChips: document.getElementById('quick-chips'),

        // Istorija
        historySection: document.getElementById('history-section'),
        historyChips: document.getElementById('history-chips'),
        clearHistoryBtn: document.getElementById('clear-history-btn'),

        // Glavna kartica
        characterCard: document.getElementById('character-card'),
        closeCardBtn: document.getElementById('close-card-btn'),
        charName: document.getElementById('char-name'),
        charOriginalName: document.getElementById('char-original-name'),
        badgeRace: document.getElementById('badge-race'),
        badgeHouse: document.getElementById('badge-house'),
        badgeGender: document.getElementById('badge-gender'),
        charAliasesSection: document.getElementById('char-aliases-section'),
        charAliases: document.getElementById('char-aliases'),

        // Rodbina
        charFather: document.getElementById('char-father'),
        charMother: document.getElementById('char-mother'),
        charSpouse: document.getElementById('char-spouse'),
        charChildren: document.getElementById('char-children'),
        famFatherWrap: document.getElementById('fam-father-wrap'),
        famMotherWrap: document.getElementById('fam-mother-wrap'),
        famSpouseWrap: document.getElementById('fam-spouse-wrap'),
        famChildrenWrap: document.getElementById('fam-children-wrap'),

        charDescription: document.getElementById('char-description'),
        backNavBtn: document.getElementById('back-nav-btn'),

        // Desni panel
        sidePanel: document.getElementById('side-panel'),
        sidePanelBackdrop: document.getElementById('side-panel-backdrop'),
        sidePanelCloseBtn: document.getElementById('side-panel-close-btn'),
        panelCharName: document.getElementById('panel-char-name'),
        panelCharOriginalName: document.getElementById('panel-char-original-name'),
        panelBadgeRace: document.getElementById('panel-badge-race'),
        panelBadgeHouse: document.getElementById('panel-badge-house'),
        panelCharDescription: document.getElementById('panel-char-description'),
        panelFamilyChips: document.getElementById('panel-family-chips'),
        panelFamilySection: document.getElementById('panel-family-section'),
        panelPromoteBtn: document.getElementById('panel-promote-btn')
      };
    }

    renderMainCard(char, repository) {
      if (!char) {
        this.dom.characterCard.hidden = true;
        this.dom.emptyState.hidden = false;
        return;
      }

      this.dom.emptyState.hidden = true;
      this.dom.characterCard.hidden = false;

      this.dom.charName.textContent = char.name;
      this.dom.charOriginalName.textContent = char.name_original || '';

      // Badges
      this.dom.badgeRace.textContent = char.race || 'Nepoznato';
      this.dom.badgeRace.className = `badge badge-race ${this.getRaceClass(char.race)}`;

      this.renderBadge(this.dom.badgeHouse, char.house);
      this.renderBadge(this.dom.badgeGender, char.gender);

      // Alijasi
      if (char.aliases && char.aliases.length > 0) {
        this.dom.charAliases.innerHTML = char.aliases
          .map(a => `<span class="alias-tag">${TextParser.escapeHTML(a)}</span>`)
          .join('');
        this.dom.charAliasesSection.hidden = false;
      } else {
        this.dom.charAliasesSection.hidden = true;
      }

      // Rodbina (kompaktna traka)
      this.renderFamilyRelation(this.dom.charFather, this.dom.famFatherWrap, char.father, repository);
      this.renderFamilyRelation(this.dom.charMother, this.dom.famMotherWrap, char.mother, repository);
      this.renderFamilyRelation(this.dom.charSpouse, this.dom.famSpouseWrap, char.spouse, repository);
      this.renderChildren(this.dom.charChildren, this.dom.famChildrenWrap, char.children, repository);

      // Opis sa linkovanim entitetima
      this.dom.charDescription.innerHTML = TextParser.linkify(char.description, char.id);
      this.dom.backNavBtn.hidden = window.history.length <= 1;
    }

    renderSidePanel(entity, repository, onPromote, onSelectRelation) {
      if (!entity) {
        this.closeSidePanel();
        return;
      }

      this.dom.panelCharName.textContent = entity.name;
      this.dom.panelCharOriginalName.textContent = entity.name_original || '';

      this.dom.panelBadgeRace.textContent = entity.race || 'Biće Arde';
      this.dom.panelBadgeRace.className = `badge badge-race ${this.getRaceClass(entity.race)}`;
      this.renderBadge(this.dom.panelBadgeHouse, entity.house);

      this.dom.panelCharDescription.innerHTML = TextParser.linkify(entity.description, entity.id);

      // Veze unutar panela
      const relations = [];
      if (entity.spouse) relations.push({ id: entity.spouse, label: 'Supružnik' });
      if (entity.father) relations.push({ id: entity.father, label: 'Otac' });
      if (entity.mother) relations.push({ id: entity.mother, label: 'Majka' });
      if (entity.children) entity.children.forEach(c => relations.push({ id: c, label: 'Dete' }));

      this.dom.panelFamilyChips.innerHTML = '';
      if (relations.length > 0) {
        this.dom.panelFamilySection.hidden = false;
        relations.forEach(rel => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'panel-chip';
          btn.textContent = `${rel.label}: ${repository.getDisplayName(rel.id)}`;
          btn.addEventListener('click', () => onSelectRelation(rel.id));
          this.dom.panelFamilyChips.appendChild(btn);
        });
      } else {
        this.dom.panelFamilySection.hidden = true;
      }

      // Dugme za otvaranje kao glavni profil
      this.dom.panelPromoteBtn.onclick = onPromote;

      this.openSidePanel();
    }

    openSidePanel() {
      this.dom.sidePanel.hidden = false;
      this.dom.sidePanelBackdrop.hidden = false;
      requestAnimationFrame(() => {
        this.dom.sidePanel.classList.add('open');
        this.dom.sidePanelBackdrop.classList.add('open');
      });
    }

    closeSidePanel() {
      this.dom.sidePanel.classList.remove('open');
      this.dom.sidePanelBackdrop.classList.remove('open');
      setTimeout(() => {
        if (!this.dom.sidePanel.classList.contains('open')) {
          this.dom.sidePanel.hidden = true;
          this.dom.sidePanelBackdrop.hidden = true;
        }
      }, 280);
    }

    renderHistory(historyIds, repository, onSelect) {
      if (!historyIds || historyIds.length === 0) {
        this.dom.historySection.hidden = true;
        return;
      }

      this.dom.historyChips.innerHTML = '';
      historyIds.forEach(id => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'history-chip';
        btn.textContent = repository.getDisplayName(id);
        btn.addEventListener('click', () => onSelect(id));
        this.dom.historyChips.appendChild(btn);
      });
      this.dom.historySection.hidden = false;
    }

    renderQuickChips(ids, repository, onSelect) {
      this.dom.quickChips.innerHTML = '';
      ids.forEach(id => {
        const char = repository.getById(id);
        if (char) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chip-btn';
          btn.textContent = char.name;
          btn.addEventListener('click', () => onSelect(char.id));
          this.dom.quickChips.appendChild(btn);
        }
      });
    }

    renderSearchResults(results, onSelect) {
      this.dom.searchResults.innerHTML = '';
      if (results.length === 0) {
        this.dom.searchResults.innerHTML = '<div class="no-results-msg">Nema pronađenih likova.</div>';
        this.dom.searchResults.hidden = false;
        return;
      }

      results.forEach(char => {
        const item = document.createElement('div');
        item.className = 'search-result-item';
        item.innerHTML = `
          <div class="result-main">
            <span class="result-name">${TextParser.escapeHTML(char.name)}</span>
            <span class="result-sub">${TextParser.escapeHTML(char.name_original || '')}</span>
          </div>
          <span class="result-badge">${TextParser.escapeHTML(char.race)}</span>
        `;
        item.addEventListener('click', () => onSelect(char.id));
        this.dom.searchResults.appendChild(item);
      });
      this.dom.searchResults.hidden = false;
    }

    // Pomoćne metode renderera
    renderBadge(badgeEl, value) {
      if (value) {
        badgeEl.textContent = value;
        badgeEl.hidden = false;
      } else {
        badgeEl.hidden = true;
      }
    }

    renderFamilyRelation(valEl, wrapEl, relId, repository) {
      if (!relId) {
        wrapEl.hidden = true;
        valEl.innerHTML = '-';
        return;
      }
      wrapEl.hidden = false;
      const char = repository.getById(relId);
      if (char) {
        valEl.innerHTML = `<button type="button" class="node-link" data-entity-id="${char.id}">${TextParser.escapeHTML(char.name)}</button>`;
      } else {
        valEl.innerHTML = `<button type="button" class="node-link" data-entity-id="${relId}">${TextParser.escapeHTML(TextParser.formatIdToTitle(relId))}</button>`;
      }
    }

    renderChildren(valEl, wrapEl, childrenIds, repository) {
      if (!childrenIds || childrenIds.length === 0) {
        wrapEl.hidden = true;
        valEl.innerHTML = '-';
        return;
      }
      wrapEl.hidden = false;
      valEl.innerHTML = childrenIds.map(childId => {
        const char = repository.getById(childId);
        const name = char ? char.name : TextParser.formatIdToTitle(childId);
        return `<button type="button" class="node-link" data-entity-id="${childId}">${TextParser.escapeHTML(name)}</button>`;
      }).join(', ');
    }

    getRaceClass(race) {
      if (!race) return '';
      const r = race.toLowerCase();
      if (r.includes('pali')) return 'pali';
      if (r.includes('vala')) return 'vala';
      if (r.includes('maja')) return 'maja';
      if (r.includes('vilovnjak')) return 'vilovnjak';
      return '';
    }
  }

  // =========================================================================
  // 6. CONTROLLER / APP (Povezivanje slojeva i upravljanje događajima)
  // =========================================================================
  class TolkienApp {
    constructor() {
      this.storage = new StorageService();
      this.repo = new CharacterRepository();
      this.view = new View();
      this.router = new Router(this.onRouteChanged.bind(this));
      this.currentFilter = 'all';
    }

    async start() {
      try {
        await this.repo.fetchCharacters('./characters.json');
      } catch (e) {
        console.error('Greška pri učitavanju karaktera:', e);
      }

      this.bindEvents();
      this.renderInitialViews();

      // Izvrši početno rutiranje
      this.onRouteChanged(this.router.getRoute());
    }

    renderInitialViews() {
      const featured = ['manwe', 'ulmo', 'tingol', 'melijana', 'mairon_sauron', 'finve', 'tulkas'];
      this.view.renderQuickChips(featured, this.repo, id => this.selectMainCharacter(id));
      this.updateHistoryView();
    }

    updateHistoryView() {
      this.view.renderHistory(this.storage.getHistory(), this.repo, id => this.selectMainCharacter(id));
    }

    onRouteChanged({ charId, inspectId }) {
      const mainChar = charId ? this.repo.getById(charId) : null;
      this.view.renderMainCard(mainChar, this.repo);

      if (charId) {
        this.storage.add(charId);
        this.updateHistoryView();
      }

      if (inspectId) {
        const inspectEntity = this.repo.getById(inspectId) || {
          id: inspectId,
          name: TextParser.formatIdToTitle(inspectId),
          name_original: '',
          race: 'Lik iz predanja',
          description: 'Ovaj lik se pominje u hronikama Prvog doba i biće detaljno opisan u bazi.'
        };

        this.view.renderSidePanel(
          inspectEntity,
          this.repo,
          () => this.selectMainCharacter(inspectEntity.id),
          relId => this.openInspector(relId)
        );
      } else {
        this.view.closeSidePanel();
      }
    }

    selectMainCharacter(charId) {
      this.router.navigate(charId, null, true);
    }

    openInspector(entityId) {
      const { charId } = this.router.getRoute();
      this.router.navigate(charId, entityId, true);
    }

    closeInspector() {
      const { charId } = this.router.getRoute();
      this.router.navigate(charId, null, true);
    }

    bindEvents() {
      // Delegirani klik na entitete i rodbinske linkove
      document.addEventListener('click', e => {
        const link = e.target.closest('.desc-entity-link, .node-link');
        if (link) {
          e.preventDefault();
          this.openInspector(link.dataset.entityId);
          return;
        }

        if (!e.target.closest('.search-section')) {
          this.view.dom.searchResults.hidden = true;
        }
      });

      // Zatvaranje desnog panela
      this.view.dom.sidePanelCloseBtn.addEventListener('click', () => this.closeInspector());
      this.view.dom.sidePanelBackdrop.addEventListener('click', () => this.closeInspector());

      // Prečica Escape
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          if (!this.view.dom.sidePanel.hidden) this.closeInspector();
          else this.view.dom.searchResults.hidden = true;
        }
      });

      // Zatvaranje glavne kartice
      this.view.dom.closeCardBtn.addEventListener('click', () => {
        this.router.navigate(null, null, true);
      });

      // Back dugme
      this.view.dom.backNavBtn.addEventListener('click', () => window.history.back());

      // Brisanje istorije
      this.view.dom.clearHistoryBtn.addEventListener('click', () => {
        this.storage.clear();
        this.updateHistoryView();
      });

      // Pretraga
      this.view.dom.searchInput.addEventListener('input', e => {
        const q = e.target.value.trim();
        this.view.dom.clearSearchBtn.hidden = q.length === 0;
        if (!q) {
          this.view.dom.searchResults.hidden = true;
          return;
        }
        const matches = this.repo.search(q, this.currentFilter);
        this.view.renderSearchResults(matches, id => {
          this.view.dom.searchResults.hidden = true;
          this.view.dom.searchInput.value = '';
          this.view.dom.clearSearchBtn.hidden = true;
          this.selectMainCharacter(id);
        });
      });

      this.view.dom.clearSearchBtn.addEventListener('click', () => {
        this.view.dom.searchInput.value = '';
        this.view.dom.clearSearchBtn.hidden = true;
        this.view.dom.searchResults.hidden = true;
        this.view.dom.searchInput.focus();
      });

      // Filter pills
      this.view.dom.filterPills.addEventListener('click', e => {
        const pill = e.target.closest('.pill');
        if (!pill) return;
        this.view.dom.filterPills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        this.currentFilter = pill.dataset.filter;

        const q = this.view.dom.searchInput.value.trim();
        if (q) {
          const matches = this.repo.search(q, this.currentFilter);
          this.view.renderSearchResults(matches, id => this.selectMainCharacter(id));
        }
      });
    }
  }

  // Pokretanje
  document.addEventListener('DOMContentLoaded', () => {
    const app = new TolkienApp();
    app.start();
  });
})();
