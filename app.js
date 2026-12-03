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

  const APP_TITLE = 'Silmarilion Indeks';
  const DEFAULT_TYPE = 'character';
  const TYPE_LABELS = {
    character: 'Lik',
    place: 'Mesto',
    group: 'Grupa',
    race: 'Rasa',
    item: '⚔️ Predmet'
  };
  const TYPE_PLURAL_LABELS = {
    character: 'Likovi',
    place: 'Lokacije',
    group: 'Grupe',
    race: 'Rase i narodi',
    item: 'Predmeti'
  };
  const SEARCH_TYPE_BADGES = {
    character: { icon: '👤', label: 'Lik' },
    place: { icon: '📍', label: 'Mesto' },
    race: { icon: '🛡️', label: 'Rasa / Narod' },
    item: { icon: '⚔️', label: 'Predmet' },
    group: { icon: '👥', label: 'Grupa' }
  };
  const TREES_LABEL = 'Porodična stabla';
  const DATA_SOURCES = [
    { url: './db/characters.json' },
    { url: './db/races.json', type: 'race' },
    { url: './db/locations.json', type: 'place' },
    { url: './db/items.json', type: 'item' }
  ];
  const TREES_SOURCE = './db/family_trees.json';
  const TREE_INDEX_ID = 'all';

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

    remove(item) {
      try {
        localStorage.setItem(this.key, JSON.stringify(this.getHistory().filter(i => i !== item)));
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
    static linkify(text, currentId, action = 'inspect') {
      if (!text) return '';
      return this.escapeHTML(text).replace(/\(([^)]+)\)\[([^\]]+)\]/g, (match, label, entityId) => {
        if (entityId === currentId) {
          return `<span class="desc-self-ref">${label}</span>`;
        }
        return `<button type="button" class="desc-entity-link" data-action="${action}" data-entity-id="${entityId}" title="Brzi uvid">${label}</button>`;
      });
    }

    static normalize(str) {
      if (!str) return '';
      return str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'dj')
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
  // 3. REPOSITORY (Izvor istine za entitete: likove, mesta, grupe)
  // =========================================================================
  class EntityRepository {
    constructor() {
      this.entities = [];
      this.entityMap = new Map();
      this.indexMap = new Map();
      this.searchIndex = [];
    }

    static async fetchSource({ url, type }) {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Neuspešno učitavanje baze ${url}: ${response.status}`);
      }
      const entities = await response.json();
      return type ? entities.map(entity => ({ ...entity, kind: entity.type, type })) : entities;
    }

    async fetchEntities(sources) {
      const results = await Promise.all(sources.map(source => EntityRepository.fetchSource(source)));
      this.entities = results.flat();
      this.entityMap.clear();
      this.indexMap.clear();
      this.entities.forEach((entity, index) => {
        this.entityMap.set(entity.id, entity);
        this.indexMap.set(entity.id, index);
      });
      this.searchIndex = this.entities.map(entity => ({
        entity,
        names: [entity.name, entity.name_original, ...(entity.aliases || [])]
          .filter(Boolean)
          .map(n => TextParser.normalize(n))
      }));
      return this.entities;
    }

    countByType() {
      const counts = new Map();
      this.entities.forEach(entity => {
        const type = EntityRepository.getType(entity);
        counts.set(type, (counts.get(type) || 0) + 1);
      });
      return counts;
    }

    static getType(entity) {
      return (entity && entity.type) || DEFAULT_TYPE;
    }

    static isItem(entity) {
      return EntityRepository.getType(entity) === 'item';
    }

    static getItemCreator(entity) {
      if (!EntityRepository.isItem(entity)) return null;
      return entity.creator || entity.maker || null;
    }

    static getItemOwners(entity) {
      if (!EntityRepository.isItem(entity)) return [];
      return entity.owners || entity.notable_owners || [];
    }

    static getRaceGroup(entity) {
      if (!entity || !entity.race) return null;
      return entity.race.replace(/\s*\(.*\)\s*$/, '').trim();
    }

    getById(id) {
      return this.entityMap.get(id) || null;
    }

    getAdjacent(id) {
      const index = this.indexMap.get(id);
      if (index === undefined) return { prev: null, next: null };
      return {
        prev: this.entities[index - 1] || null,
        next: this.entities[index + 1] || null
      };
    }

    getRandom(excludeId) {
      const candidates = this.entities.filter(entity => entity.id !== excludeId);
      if (candidates.length === 0) return null;
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    getDisplayName(id) {
      const entity = this.getById(id);
      return entity ? entity.name : TextParser.formatIdToTitle(id);
    }

    static scoreName(name, query) {
      if (name === query) return 0;
      if (name.startsWith(query)) return 1;
      if (name.includes(' ' + query)) return 2;
      if (name.includes(query)) return 3;
      return Infinity;
    }

    search(query, limit = 8) {
      const normQ = TextParser.normalize(query);
      const scored = [];

      this.searchIndex.forEach(({ entity, names }) => {
        if (!normQ) return;
        const best = names.reduce((min, name, i) => {
          const s = EntityRepository.scoreName(name, normQ) * 2 + (i === 0 ? 0 : 1);
          return Math.min(min, s);
        }, Infinity);
        if (best !== Infinity) scored.push({ entity, score: best });
      });

      return scored
        .sort((a, b) => a.score - b.score || a.entity.name.localeCompare(b.entity.name, 'sr'))
        .slice(0, limit)
        .map(s => s.entity);
    }
  }

  class FamilyTreeRepository {
    constructor() {
      this.trees = [];
      this.treeMap = new Map();
      this.memberIndex = new Map();
    }

    async fetchTrees(url) {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Neuspešno učitavanje baze ${url}: ${response.status}`);
      }
      this.trees = await response.json();
      this.treeMap.clear();
      this.memberIndex.clear();
      this.trees.forEach(tree => {
        this.treeMap.set(tree.id, tree);
        FamilyTreeRepository.getRootNodes(tree).forEach(node => this.indexNode(node, tree.id));
      });
      return this.trees;
    }

    static getRootNodes(tree) {
      return [tree.root, ...(tree.branches || [])].filter(Boolean);
    }

    static getUnions(node) {
      const unions = (node.spouses || []).map(union => ({
        spouseId: union.spouse_id || null,
        spouseName: union.name || null,
        children: union.children || []
      }));
      if (node.spouse_id || node.spouse_name || (node.children && node.children.length > 0)) {
        unions.push({
          spouseId: node.spouse_id || null,
          spouseName: node.spouse_name || null,
          children: node.children || []
        });
      }
      return unions;
    }

    addMember(charId, treeId) {
      if (!charId) return;
      if (!this.memberIndex.has(charId)) this.memberIndex.set(charId, new Set());
      this.memberIndex.get(charId).add(treeId);
    }

    indexNode(node, treeId) {
      this.addMember(node.char_id, treeId);
      FamilyTreeRepository.getUnions(node).forEach(union => {
        this.addMember(union.spouseId, treeId);
        union.children.forEach(child => this.indexNode(child, treeId));
      });
    }

    getById(id) {
      return this.treeMap.get(id) || null;
    }

    getTreesForCharacter(charId) {
      const ids = this.memberIndex.get(charId);
      return ids ? [...ids].map(id => this.treeMap.get(id)) : [];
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
      return {
        charId: params.get('char') || null,
        treeId: params.get('tree') || null,
        inspectId: params.get('inspect') || null,
        quiz: params.get('quiz') === '1'
      };
    }

    navigate({ charId = null, treeId = null, inspectId = null, quiz = false } = {}, pushHistory = true) {
      const params = new URLSearchParams();
      if (charId) params.set('char', charId);
      if (treeId) params.set('tree', treeId);
      if (quiz) params.set('quiz', '1');
      if (inspectId) params.set('inspect', inspectId);

      const search = params.toString() ? '?' + params.toString() : '';
      const url = search || window.location.pathname;

      if (pushHistory) {
        if (window.location.search !== search) {
          window.history.pushState({ char: charId, tree: treeId, inspect: inspectId, quiz }, '', url);
        }
      } else {
        window.history.replaceState({ char: charId, tree: treeId, inspect: inspectId, quiz }, '', url);
      }

      this.onRouteChange({ charId, treeId, inspectId, quiz });
    }
  }

  // =========================================================================
  // 5. VIEW (Upravljanje DOM-om i prikazom)
  // =========================================================================
  class View {
    constructor() {
      this.activeResultIndex = -1;
      this.panelReturnFocus = null;

      this.dom = {
        searchInput: document.getElementById('search-input'),
        clearSearchBtn: document.getElementById('clear-search-btn'),
        searchResults: document.getElementById('search-results'),
        emptyState: document.getElementById('empty-state'),
        loadError: document.getElementById('load-error'),
        statsSection: document.getElementById('stats-section'),
        statsGrid: document.getElementById('stats-grid'),

        // Istorija
        historySection: document.getElementById('history-section'),
        historyChips: document.getElementById('history-chips'),
        clearHistoryBtn: document.getElementById('clear-history-btn'),

        remindersSection: document.getElementById('reminders-section'),
        reminderChips: document.getElementById('reminder-chips'),
        copyRemindersBtn: document.getElementById('copy-reminders-btn'),
        clearRemindersBtn: document.getElementById('clear-reminders-btn'),

        // Glavna kartica
        characterCard: document.getElementById('character-card'),
        closeCardBtn: document.getElementById('close-card-btn'),
        homeBtn: document.getElementById('home-btn'),
        randomCharBtn: document.getElementById('random-char-btn'),
        charName: document.getElementById('char-name'),
        charOriginalName: document.getElementById('char-original-name'),
        badgeRace: document.getElementById('badge-race'),
        badgeHouse: document.getElementById('badge-house'),
        badgeGender: document.getElementById('badge-gender'),
        charAliasesSection: document.getElementById('char-aliases-section'),
        charAliases: document.getElementById('char-aliases'),

        // Rodbina
        charFamilyBar: document.getElementById('char-family-bar'),
        charFather: document.getElementById('char-father'),
        charMother: document.getElementById('char-mother'),
        charSpouse: document.getElementById('char-spouse'),
        charChildren: document.getElementById('char-children'),
        famFatherWrap: document.getElementById('fam-father-wrap'),
        famMotherWrap: document.getElementById('fam-mother-wrap'),
        famSpouseWrap: document.getElementById('fam-spouse-wrap'),
        famChildrenWrap: document.getElementById('fam-children-wrap'),
        famTreesWrap: document.getElementById('fam-trees-wrap'),

        itemInfoBar: document.getElementById('item-info-bar'),
        itemCreator: document.getElementById('item-creator'),
        itemCreatorWrap: document.getElementById('item-creator-wrap'),
        itemOwners: document.getElementById('item-owners'),
        itemOwnersWrap: document.getElementById('item-owners-wrap'),
        charTreesToggle: document.getElementById('char-trees-toggle'),
        charTrees: document.getElementById('char-trees'),

        treeView: document.getElementById('tree-view'),
        treeTitle: document.getElementById('tree-title'),
        treeOriginalName: document.getElementById('tree-original-name'),
        treeDescription: document.getElementById('tree-description'),
        treeList: document.getElementById('tree-list'),
        treeBody: document.getElementById('tree-body'),
        treeFooter: document.getElementById('tree-footer'),
        closeTreeBtn: document.getElementById('close-tree-btn'),

        quizView: document.getElementById('quiz-view'),
        quizBody: document.getElementById('quiz-body'),
        closeQuizBtn: document.getElementById('close-quiz-btn'),

        charDescription: document.getElementById('char-description'),
        prevCharBtn: document.getElementById('prev-char-btn'),
        nextCharBtn: document.getElementById('next-char-btn'),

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

    renderLoadError() {
      this.dom.loadError.hidden = false;
    }

    renderDocumentTitle(entity) {
      document.title = entity ? `${entity.name} | ${APP_TITLE}` : `${APP_TITLE} | Tolkinov Vodič kroz Likove`;
    }

    renderCharacterTrees(trees) {
      this.dom.famTreesWrap.hidden = trees.length === 0;
      this.dom.famTreesWrap.open = false;
      this.dom.charTreesToggle.textContent = `🌳 Stabla (${trees.length})`;
      this.dom.charTrees.innerHTML = '';
      trees.forEach(tree => {
        this.dom.charTrees.appendChild(this.createEntityButton('node-link', 'tree', tree.id, tree.name));
      });
    }

    hideTreeView() {
      this.dom.treeView.hidden = true;
    }

    showQuizView() {
      this.dom.emptyState.hidden = true;
      this.dom.characterCard.hidden = true;
      this.dom.quizView.hidden = false;
    }

    hideQuizView() {
      this.dom.quizView.hidden = true;
    }

    renderTreeView(tree, trees, repository) {
      this.dom.emptyState.hidden = true;
      this.dom.characterCard.hidden = true;
      this.dom.treeView.hidden = false;

      const isIndex = !tree;
      this.dom.treeList.hidden = !isIndex;
      this.dom.treeBody.hidden = isIndex;
      this.dom.treeFooter.hidden = isIndex;

      if (isIndex) {
        this.dom.treeTitle.textContent = 'Poznate loze Arde';
        this.dom.treeOriginalName.textContent = '';
        this.dom.treeDescription.textContent = 'Izaberite porodično stablo za prikaz rodoslova.';
        this.dom.treeBody.innerHTML = '';
        this.dom.treeList.innerHTML = trees.map(t => `
          <button type="button" class="tree-list-item" data-action="tree" data-entity-id="${TextParser.escapeHTML(t.id)}">
            <span class="result-name">${TextParser.escapeHTML(t.name)}</span>
            <span class="result-sub">${TextParser.escapeHTML(t.name_original || '')}</span>
          </button>
        `).join('');
        return;
      }

      this.dom.treeTitle.textContent = tree.name;
      this.dom.treeOriginalName.textContent = tree.name_original || '';
      this.dom.treeDescription.innerHTML = TextParser.linkify(tree.description, null);
      this.dom.treeList.innerHTML = '';

      const [root, ...branches] = FamilyTreeRepository.getRootNodes(tree);
      const rootHtml = root ? `<ul class="tree-root">${this.renderTreeNode(root, repository)}</ul>` : '';
      const branchesHtml = branches.length > 0
        ? `<h3 class="tree-branches-title">Ogranci</h3><ul class="tree-root">${branches.map(b => this.renderTreeNode(b, repository)).join('')}</ul>`
        : '';
      this.dom.treeBody.innerHTML = rootHtml + branchesHtml;
      this.centerTree();
    }

    centerTree() {
      const body = this.dom.treeBody;
      requestAnimationFrame(() => {
        body.scrollLeft = (body.scrollWidth - body.clientWidth) / 2;
        body.scrollTop = 0;
      });
    }

    renderTreePerson(charId, name, repository, className) {
      const label = TextParser.escapeHTML(name || repository.getDisplayName(charId));
      if (!charId) return `<span class="${className} tree-person-unlinked">${label}</span>`;
      return `<button type="button" class="${className}" data-action="inspect" data-entity-id="${TextParser.escapeHTML(charId)}">${label}</button>`;
    }

    renderTreeSpouse(union, repository) {
      if (!union.spouseId && !union.spouseName) return '';
      return `<span class="tree-spouse"><span class="tree-union-mark" aria-label="u braku sa">⚭</span>${this.renderTreePerson(union.spouseId, union.spouseName, repository, 'tree-spouse-link')}</span>`;
    }

    renderTreeChildren(children, repository) {
      if (children.length === 0) return '';
      return `<ul>${children.map(child => this.renderTreeNode(child, repository)).join('')}</ul>`;
    }

    renderTreeNode(node, repository) {
      const unions = FamilyTreeRepository.getUnions(node);
      const single = unions.length === 1 ? unions[0] : null;
      const title = node.title ? `<span class="tree-title">${TextParser.escapeHTML(node.title)}</span>` : '';
      const person = `
        <div class="tree-card">
          <div class="tree-card-names">
            ${this.renderTreePerson(node.char_id, node.name, repository, 'tree-person')}
            ${single ? this.renderTreeSpouse(single, repository) : ''}
          </div>
          ${title}
        </div>`;

      if (single) {
        return `<li>${person}${this.renderTreeChildren(single.children, repository)}</li>`;
      }

      const unionsHtml = unions.map(union => `
        <li class="tree-union">
          <div class="tree-union-label">${this.renderTreeSpouse(union, repository)}</div>
          ${this.renderTreeChildren(union.children, repository)}
        </li>`).join('');
      return `<li>${person}${unionsHtml ? `<ul>${unionsHtml}</ul>` : ''}</li>`;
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
      this.dom.badgeRace.textContent = this.getPrimaryBadgeText(char, 'Nepoznato');
      this.dom.badgeRace.className = `badge badge-race ${this.getRaceClass(char.race)}`;

      this.renderBadge(this.dom.badgeHouse, this.getSecondaryBadgeText(char));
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
      this.dom.charFamilyBar.hidden = EntityRepository.getType(char) !== DEFAULT_TYPE;
      this.renderFamilyRelation(this.dom.charFather, this.dom.famFatherWrap, char.father, repository);
      this.renderFamilyRelation(this.dom.charMother, this.dom.famMotherWrap, char.mother, repository);
      this.renderFamilyRelation(this.dom.charSpouse, this.dom.famSpouseWrap, char.spouse, repository);
      this.renderChildren(this.dom.charChildren, this.dom.famChildrenWrap, char.children, repository);

      this.dom.itemInfoBar.hidden = !EntityRepository.isItem(char);
      this.renderFamilyRelation(this.dom.itemCreator, this.dom.itemCreatorWrap, EntityRepository.getItemCreator(char), repository);
      this.renderChildren(this.dom.itemOwners, this.dom.itemOwnersWrap, EntityRepository.getItemOwners(char), repository);

      // Opis sa linkovanim entitetima
      this.dom.charDescription.innerHTML = TextParser.linkify(char.description, char.id);
      const { prev, next } = repository.getAdjacent(char.id);
      this.renderAdjacentButton(this.dom.prevCharBtn, prev);
      this.renderAdjacentButton(this.dom.nextCharBtn, next);
    }

    renderAdjacentButton(btn, entity) {
      btn.disabled = !entity;
      btn.dataset.entityId = entity ? entity.id : '';
      btn.title = entity ? entity.name : '';
    }

    renderSidePanel(entity, repository) {
      if (!entity) {
        this.closeSidePanel();
        return;
      }

      this.dom.panelCharName.textContent = entity.name;
      this.dom.panelCharOriginalName.textContent = entity.name_original || '';

      this.dom.panelBadgeRace.textContent = this.getPrimaryBadgeText(entity, 'Biće Arde');
      this.dom.panelBadgeRace.className = `badge badge-race ${this.getRaceClass(entity.race)}`;
      this.renderBadge(this.dom.panelBadgeHouse, this.getSecondaryBadgeText(entity));

      this.dom.panelCharDescription.innerHTML = TextParser.linkify(entity.description, entity.id, 'select');

      // Veze unutar panela
      const relations = [];
      if (entity.spouse) relations.push({ id: entity.spouse, label: 'Supružnik' });
      if (entity.father) relations.push({ id: entity.father, label: 'Otac' });
      if (entity.mother) relations.push({ id: entity.mother, label: 'Majka' });
      if (entity.children) entity.children.forEach(c => relations.push({ id: c, label: 'Dete' }));
      const creator = EntityRepository.getItemCreator(entity);
      if (creator) relations.push({ id: creator, label: 'Tvorac' });
      EntityRepository.getItemOwners(entity).forEach(o => relations.push({ id: o, label: 'Vlasnik' }));

      this.dom.panelFamilyChips.innerHTML = '';
      if (relations.length > 0) {
        this.dom.panelFamilySection.hidden = false;
        relations.forEach(rel => {
          this.dom.panelFamilyChips.appendChild(
            this.createEntityButton('panel-chip', 'select', rel.id, `${rel.label}: ${repository.getDisplayName(rel.id)}`)
          );
        });
      } else {
        this.dom.panelFamilySection.hidden = true;
      }

      // Dugme za otvaranje kao glavni profil
      this.dom.panelPromoteBtn.dataset.entityId = entity.id;

      this.openSidePanel();
    }

    openSidePanel() {
      const wasOpen = this.dom.sidePanel.classList.contains('open');
      if (!wasOpen && !this.dom.sidePanel.contains(document.activeElement)) {
        this.panelReturnFocus = document.activeElement;
      }

      this.dom.sidePanel.hidden = false;
      this.dom.sidePanelBackdrop.hidden = false;
      requestAnimationFrame(() => {
        this.dom.sidePanel.classList.add('open');
        this.dom.sidePanelBackdrop.classList.add('open');
      });
      this.dom.sidePanelCloseBtn.focus({ preventScroll: true });
    }

    closeSidePanel() {
      const wasOpen = this.dom.sidePanel.classList.contains('open');
      this.dom.sidePanel.classList.remove('open');
      this.dom.sidePanelBackdrop.classList.remove('open');

      if (wasOpen) {
        const target = this.panelReturnFocus;
        this.panelReturnFocus = null;
        if (target && document.body.contains(target) && !this.dom.sidePanel.contains(target)) {
          target.focus({ preventScroll: true });
        }
      }

      setTimeout(() => {
        if (!this.dom.sidePanel.classList.contains('open')) {
          this.dom.sidePanel.hidden = true;
          this.dom.sidePanelBackdrop.hidden = true;
        }
      }, 280);
    }

    renderHistory(historyIds, repository) {
      if (!historyIds || historyIds.length === 0) {
        this.dom.historySection.hidden = true;
        return;
      }

      this.dom.historyChips.innerHTML = '';
      historyIds.forEach(id => {
        this.dom.historyChips.appendChild(
          this.createEntityButton('history-chip', 'select', id, repository.getDisplayName(id))
        );
      });
      this.dom.historySection.hidden = false;
    }

    markReminderAdded(btn) {
      btn.disabled = true;
      btn.textContent = `✓ Podsetnik sačuvan: „${btn.dataset.reminder}”`;
    }

    renderStats(stats) {
      this.dom.statsSection.hidden = stats.length === 0;
      this.dom.statsGrid.innerHTML = stats.map(({ label, count }) => `
        <div class="stat-item">
          <span class="stat-count">${count}</span>
          <span class="stat-label">${TextParser.escapeHTML(label)}</span>
        </div>`).join('');
    }

    renderReminders(reminders) {
      this.dom.remindersSection.hidden = reminders.length === 0;
      this.dom.reminderChips.innerHTML = '';
      reminders.forEach(text => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'history-chip reminder-chip';
        btn.dataset.reminder = text;
        btn.title = 'Ukloni podsetnik';
        btn.textContent = `${text} ✕`;
        this.dom.reminderChips.appendChild(btn);
      });
    }

    renderSearchResults(results, query = '') {
      this.dom.searchResults.innerHTML = '';
      this.activeResultIndex = -1;
      this.dom.searchInput.removeAttribute('aria-activedescendant');

      if (results.length === 0) {
        this.dom.searchResults.innerHTML = '<div class="no-results-msg" role="status">Nema pronađenih rezultata.</div>';
        if (query) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'add-reminder-btn';
          btn.dataset.reminder = query;
          btn.textContent = `➕ Dodaj podsetnik za unos „${query}”`;
          this.dom.searchResults.appendChild(btn);
        }
        this.showSearchResults();
        return;
      }

      results.forEach((char, i) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.id = `search-option-${i}`;
        item.className = 'search-result-item';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        item.tabIndex = -1;
        item.dataset.action = 'search-select';
        item.dataset.entityId = char.id;
        const type = EntityRepository.getType(char);
        const typeBadge = SEARCH_TYPE_BADGES[type] || SEARCH_TYPE_BADGES[DEFAULT_TYPE];
        const subText = [char.name_original, char.race || char.kind].filter(Boolean).join(' · ');
        item.innerHTML = `
          <span class="result-main">
            <span class="result-name">
              <span class="result-icon" aria-hidden="true">${typeBadge.icon}</span> ${TextParser.escapeHTML(char.name)}
            </span>
            <span class="result-sub">${TextParser.escapeHTML(subText)}</span>
          </span>
          <span class="result-badge result-type-${TextParser.escapeHTML(type)}">${TextParser.escapeHTML(typeBadge.label)}</span>
        `;
        this.dom.searchResults.appendChild(item);
      });
      this.showSearchResults();
    }

    showSearchResults() {
      this.dom.searchResults.hidden = false;
      this.dom.searchInput.setAttribute('aria-expanded', 'true');
    }

    hideSearchResults() {
      this.dom.searchResults.hidden = true;
      this.activeResultIndex = -1;
      this.dom.searchInput.setAttribute('aria-expanded', 'false');
      this.dom.searchInput.removeAttribute('aria-activedescendant');
    }

    resetSearch() {
      this.dom.searchInput.value = '';
      this.dom.clearSearchBtn.hidden = true;
      this.hideSearchResults();
    }

    moveActiveResult(step) {
      const items = this.dom.searchResults.querySelectorAll('.search-result-item');
      if (this.dom.searchResults.hidden || items.length === 0) return;

      this.activeResultIndex = (this.activeResultIndex + step + items.length) % items.length;
      items.forEach((item, i) => {
        const isActive = i === this.activeResultIndex;
        item.classList.toggle('highlighted', isActive);
        item.setAttribute('aria-selected', String(isActive));
      });

      const active = items[this.activeResultIndex];
      this.dom.searchInput.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    }

    getActiveResultId() {
      if (this.dom.searchResults.hidden || this.activeResultIndex < 0) return null;
      const items = this.dom.searchResults.querySelectorAll('.search-result-item');
      const active = items[this.activeResultIndex];
      return active ? active.dataset.entityId : null;
    }

    // Pomoćne metode renderera
    createEntityButton(className, action, entityId, label) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = className;
      btn.dataset.action = action;
      btn.dataset.entityId = entityId;
      btn.textContent = label;
      return btn;
    }

    getPrimaryBadgeText(entity, fallback) {
      if (EntityRepository.isItem(entity)) return TYPE_LABELS.item;
      if (entity.race) return entity.race;
      if (entity.kind) return entity.kind;
      return TYPE_LABELS[EntityRepository.getType(entity)] || fallback;
    }

    getSecondaryBadgeText(entity) {
      if (entity.house) return entity.house;
      return EntityRepository.isItem(entity) ? entity.kind : null;
    }

    renderBadge(badgeEl, value) {
      if (value) {
        badgeEl.textContent = value;
        badgeEl.hidden = false;
      } else {
        badgeEl.hidden = true;
      }
    }

    renderEntityLink(relId, repository) {
      return `<button type="button" class="node-link" data-action="inspect" data-entity-id="${TextParser.escapeHTML(relId)}">${TextParser.escapeHTML(repository.getDisplayName(relId))}</button>`;
    }

    renderFamilyRelation(valEl, wrapEl, relId, repository) {
      if (!relId) {
        wrapEl.hidden = true;
        valEl.innerHTML = '-';
        return;
      }
      wrapEl.hidden = false;
      valEl.innerHTML = this.renderEntityLink(relId, repository);
    }

    renderChildren(valEl, wrapEl, childrenIds, repository) {
      if (!childrenIds || childrenIds.length === 0) {
        wrapEl.hidden = true;
        valEl.innerHTML = '-';
        return;
      }
      wrapEl.hidden = false;
      valEl.innerHTML = childrenIds.map(childId => this.renderEntityLink(childId, repository)).join(', ');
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
      this.reminders = new StorageService('tolkien_missing_entries', 100);
      this.repo = new EntityRepository();
      this.treeRepo = new FamilyTreeRepository();
      this.view = new View();
      this.router = new Router(this.onRouteChanged.bind(this));
      this.quiz = new window.TolkienQuiz.QuizController(
        { repo: this.repo, treeRepo: this.treeRepo, EntityRepository, FamilyTreeRepository, TextParser },
        this.view.dom.quizBody
      );
    }

    async start() {
      const [entitiesResult, treesResult] = await Promise.allSettled([
        this.repo.fetchEntities(DATA_SOURCES),
        this.treeRepo.fetchTrees(TREES_SOURCE)
      ]);
      if (entitiesResult.status === 'rejected') {
        console.error('Greška pri učitavanju karaktera:', entitiesResult.reason);
        this.view.renderLoadError();
      }
      if (treesResult.status === 'rejected') {
        console.error('Greška pri učitavanju porodičnih stabala:', treesResult.reason);
      }

      this.bindEvents();
      this.renderInitialViews();

      // Izvrši početno rutiranje
      this.onRouteChanged(this.router.getRoute());
    }

    renderInitialViews() {
      this.updateStatsView();
      this.updateHistoryView();
      this.updateRemindersView();
    }

    updateStatsView() {
      const stats = [...this.repo.countByType()].map(([type, count]) => ({
        label: TYPE_PLURAL_LABELS[type] || type,
        count
      }));
      if (this.treeRepo.trees.length) stats.push({ label: TREES_LABEL, count: this.treeRepo.trees.length });
      this.view.renderStats(stats);
    }

    updateRemindersView() {
      this.view.renderReminders(this.reminders.getHistory());
    }

    updateHistoryView() {
      const validIds = this.storage.getHistory().filter(id => this.repo.getById(id));
      this.view.renderHistory(validIds, this.repo);
    }

    onRouteChanged({ charId, treeId, inspectId, quiz }) {
      const mainChar = charId ? this.repo.getById(charId) : null;
      this.view.renderMainCard(mainChar, this.repo);
      this.view.renderDocumentTitle(mainChar);

      if (mainChar) {
        this.view.hideTreeView();
        this.view.renderCharacterTrees(this.treeRepo.getTreesForCharacter(mainChar.id));
        this.storage.add(mainChar.id);
        this.updateHistoryView();
        this.view.hideQuizView();
      } else if (treeId) {
        this.view.hideQuizView();
        const tree = this.treeRepo.getById(treeId);
        this.view.renderTreeView(tree, this.treeRepo.trees, this.repo);
        this.view.renderDocumentTitle({ name: tree ? tree.name : 'Porodična Stabla' });
      } else if (quiz) {
        this.view.hideTreeView();
        this.view.showQuizView();
        this.quiz.show();
        this.view.renderDocumentTitle({ name: 'Kviz' });
      } else {
        this.view.hideTreeView();
        this.view.hideQuizView();
      }

      if (inspectId) {
        const inspectEntity = this.repo.getById(inspectId) || {
          id: inspectId,
          name: TextParser.formatIdToTitle(inspectId),
          name_original: '',
          race: 'Lik iz predanja',
          description: 'Ovaj lik se pominje u hronikama Prvog doba i biće detaljno opisan u bazi.'
        };

        this.view.renderSidePanel(inspectEntity, this.repo);
      } else {
        this.view.closeSidePanel();
      }
    }

    selectMainCharacter(charId) {
      this.router.navigate({ charId }, true);
    }

    openTree(treeId) {
      this.router.navigate({ treeId }, true);
    }

    openQuiz() {
      this.router.navigate({ quiz: true }, true);
    }

    goHome() {
      window.location.assign(window.location.pathname);
    }

    selectRandomCharacter() {
      const random = this.repo.getRandom(this.router.getRoute().charId);
      if (random) this.selectMainCharacter(random.id);
    }

    selectFromSearch(charId) {
      this.view.resetSearch();
      this.selectMainCharacter(charId);
    }

    openInspector(entityId) {
      this.router.navigate({ ...this.router.getRoute(), inspectId: entityId }, true);
    }

    closeInspector() {
      this.router.navigate({ ...this.router.getRoute(), inspectId: null }, true);
    }

    updateSearchResults() {
      const q = this.view.dom.searchInput.value.trim();
      this.view.dom.clearSearchBtn.hidden = q.length === 0;
      if (!q) {
        this.view.hideSearchResults();
        return;
      }
      this.view.renderSearchResults(this.repo.search(q), q);
    }

    handleEntityAction(action, entityId) {
      if (!entityId) return;
      if (action === 'inspect') this.openInspector(entityId);
      else if (action === 'select') this.selectMainCharacter(entityId);
      else if (action === 'search-select') this.selectFromSearch(entityId);
      else if (action === 'tree') this.openTree(entityId);
      else if (action === 'quiz') this.openQuiz();
    }

    bindTreePanning() {
      const body = this.view.dom.treeBody;
      let drag = null;
      let suppressClick = false;

      body.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        drag = { x: e.clientX, y: e.clientY, left: body.scrollLeft, top: body.scrollTop, moved: false };
      });

      body.addEventListener('pointermove', e => {
        if (!drag) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        if (!drag.moved) {
          drag.moved = true;
          body.setPointerCapture(e.pointerId);
          body.classList.add('dragging');
        }
        body.scrollLeft = drag.left - dx;
        body.scrollTop = drag.top - dy;
      });

      const endDrag = () => {
        if (!drag) return;
        suppressClick = drag.moved;
        drag = null;
        body.classList.remove('dragging');
      };
      body.addEventListener('pointerup', endDrag);
      body.addEventListener('pointercancel', endDrag);

      body.addEventListener('click', e => {
        if (!suppressClick) return;
        suppressClick = false;
        e.stopPropagation();
        e.preventDefault();
      }, true);
    }

    bindEvents() {
      // Delegirani klik na sve entitete (linkovi, rodbina, čipovi, rezultati pretrage)
      document.addEventListener('click', e => {
        const target = e.target.closest('[data-action]');
        if (target) {
          e.preventDefault();
          this.handleEntityAction(target.dataset.action, target.dataset.entityId);
          return;
        }

        if (!e.target.closest('.search-section')) {
          this.view.hideSearchResults();
        }
      });

      // Zatvaranje desnog panela
      this.view.dom.sidePanelCloseBtn.addEventListener('click', () => this.closeInspector());
      this.view.dom.sidePanelBackdrop.addEventListener('click', () => this.closeInspector());

      // Prečica Escape
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          if (!this.view.dom.sidePanel.hidden) this.closeInspector();
          else this.view.hideSearchResults();
        }
      });

      // Zatvaranje glavne kartice
      this.view.dom.closeCardBtn.addEventListener('click', () => {
        this.router.navigate({}, true);
      });

      this.view.dom.closeTreeBtn.addEventListener('click', () => {
        this.router.navigate({}, true);
      });

      this.view.dom.closeQuizBtn.addEventListener('click', () => {
        this.router.navigate({}, true);
      });

      this.bindTreePanning();

      this.view.dom.homeBtn.addEventListener('click', () => this.goHome());
      this.view.dom.randomCharBtn.addEventListener('click', () => this.selectRandomCharacter());

      // Brisanje istorije
      this.view.dom.clearHistoryBtn.addEventListener('click', () => {
        this.storage.clear();
        this.updateHistoryView();
      });

      this.view.dom.searchResults.addEventListener('click', e => {
        const btn = e.target.closest('.add-reminder-btn');
        if (!btn) return;
        this.reminders.add(btn.dataset.reminder);
        this.view.markReminderAdded(btn);
        this.updateRemindersView();
      });

      this.view.dom.reminderChips.addEventListener('click', e => {
        const chip = e.target.closest('.reminder-chip');
        if (!chip) return;
        this.reminders.remove(chip.dataset.reminder);
        this.updateRemindersView();
      });

      this.view.dom.copyRemindersBtn.addEventListener('click', async () => {
        const btn = this.view.dom.copyRemindersBtn;
        try {
          await navigator.clipboard.writeText(this.reminders.getHistory().join('\n'));
          btn.textContent = 'Kopirano ✓';
        } catch (err) {
          console.warn('Greška pri kopiranju:', err);
          btn.textContent = 'Greška';
        }
        setTimeout(() => { btn.textContent = 'Kopiraj'; }, 1500);
      });

      this.view.dom.clearRemindersBtn.addEventListener('click', () => {
        this.reminders.clear();
        this.updateRemindersView();
      });

      // Pretraga
      this.view.dom.searchInput.addEventListener('input', () => this.updateSearchResults());

      this.view.dom.searchInput.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          this.view.moveActiveResult(e.key === 'ArrowDown' ? 1 : -1);
        } else if (e.key === 'Enter') {
          const activeId = this.view.getActiveResultId();
          if (activeId) {
            e.preventDefault();
            this.selectFromSearch(activeId);
          }
        }
      });

      this.view.dom.clearSearchBtn.addEventListener('click', () => {
        this.view.resetSearch();
        this.view.dom.searchInput.focus();
      });
    }
  }

  // Pokretanje
  document.addEventListener('DOMContentLoaded', () => {
    const app = new TolkienApp();
    app.start();
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW registracija nije uspela:', err));
    });
  }
})();
