(function () {
  'use strict';

  const STATS_KEY = 'tolkien_quiz_stats';
  const ROUND_LENGTHS = [5, 10, 15];
  const OPTION_COUNT = 4;
  const CLUE_POINTS = [100, 70, 40, 20];
  const MAX_ATTEMPTS = 80;
  const MIN_CLUES = 3;
  const MASK_CHARACTER = '[Tajanstveni Lik]';
  const MASK_PLACE = '[Tajanstveno Mesto]';
  const GENDERED = ['muški', 'ženski'];
  const LINK_PATTERN = /\(([^)]+)\)\[([^\]]+)\]/g;
  const OPTION_KEYS = ['A', 'B', 'C', 'D'];

  const MODES = {
    classic: { icon: '📜', title: 'Ispit Predanja', description: 'Klasičan kviz sa 4 ponuđena odgovora.' },
    tree: { icon: '🌳', title: 'Rodoslovna Slagalica', description: 'Pronađite člana koji nedostaje u isečku porodičnog stabla.' },
    riddle: { icon: '❓', title: 'Ko sam ja?', description: 'Pogodite lik ili mesto iz što manje tragova.' }
  };

  const RANKS = [
    { min: 90, icon: '👑', title: 'Majstor Predanja Amana', subtitle: 'Pengolodhov naslednik', description: 'Vrhunski poznavalac najskrivenijih tajni Prvog i Trećeg doba.' },
    { min: 70, icon: '📖', title: 'Hroničar Rivendela', subtitle: '', description: 'Učenik Elrondovog doma sa dubokim znanjem rodoslova.' },
    { min: 40, icon: '📜', title: 'Gondorski pismonoša', subtitle: '', description: 'Poznavalac osnovnih saveza i istorijskih ličnosti.' },
    { min: 0, icon: '🌲', title: 'Putnik kroz Mrku šumu', subtitle: '', description: 'Početnik koji se lako izgubi u gustom granju predanja.' }
  ];

  class Random {
    static int(n) {
      return Math.floor(Math.random() * n);
    }

    static pick(items) {
      return items.length > 0 ? items[Random.int(items.length)] : null;
    }

    static shuffle(items) {
      const result = [...items];
      for (let i = result.length - 1; i > 0; i--) {
        const j = Random.int(i + 1);
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    }

    static sample(items, count) {
      return Random.shuffle(items).slice(0, count);
    }
  }

  const listJoin = items => (items.length <= 1
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} i ${items[items.length - 1]}`);

  const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

  const isFemale = entity => entity && entity.gender === 'ženski';

  const getRank = percent => RANKS.find(rank => percent >= rank.min);

  class QuizStatsService {
    constructor(key = STATS_KEY) {
      this.key = key;
    }

    static empty() {
      return {
        gamesPlayed: 0,
        totalCorrect: 0,
        totalQuestions: 0,
        highestStreak: 0,
        bestScorePercent: 0,
        bestRank: null
      };
    }

    get() {
      try {
        const raw = localStorage.getItem(this.key);
        return raw ? { ...QuizStatsService.empty(), ...JSON.parse(raw) } : QuizStatsService.empty();
      } catch (e) {
        console.warn('Greška pri čitanju statistike kviza:', e);
        return QuizStatsService.empty();
      }
    }

    record({ correct, total, bestStreak, percent }) {
      const stats = this.get();
      const isNewBest = stats.bestRank === null || percent > stats.bestScorePercent;
      stats.gamesPlayed += 1;
      stats.totalCorrect += correct;
      stats.totalQuestions += total;
      stats.highestStreak = Math.max(stats.highestStreak, bestStreak);
      if (isNewBest) {
        stats.bestScorePercent = percent;
        stats.bestRank = getRank(percent).title;
      }
      try {
        localStorage.setItem(this.key, JSON.stringify(stats));
      } catch (e) {
        console.warn('Greška pri upisu statistike kviza:', e);
      }
      return { stats, isNewBest };
    }
  }

  class QuizPool {
    constructor({ repo, EntityRepository, TextParser }) {
      this.repo = repo;
      this.EntityRepository = EntityRepository;
      this.TextParser = TextParser;
    }

    ofType(type) {
      return this.repo.entities.filter(entity => this.EntityRepository.getType(entity) === type);
    }

    characters() {
      return this.ofType('character');
    }

    places() {
      return this.ofType('place');
    }

    getOfType(id, type) {
      const entity = id ? this.repo.getById(id) : null;
      return entity && this.EntityRepository.getType(entity) === type ? entity : null;
    }

    character(id) {
      return this.getOfType(id, 'character');
    }

    raceGroup(entity) {
      return this.EntityRepository.getRaceGroup(entity);
    }

    normalize(text) {
      return this.TextParser.normalize(text);
    }

    relativesOf(subject) {
      const ids = new Set([subject.id, subject.father, subject.mother, subject.spouse, ...(subject.children || [])]);
      this.characters().forEach(c => {
        if (c.father === subject.id || c.mother === subject.id || c.spouse === subject.id || (c.children || []).includes(subject.id)) {
          ids.add(c.id);
        }
      });
      ids.delete(null);
      ids.delete(undefined);
      return ids;
    }

    placesRuledBy(id) {
      return this.places().filter(place => (place.rulers || []).includes(id));
    }

    placesInhabitedBy(id) {
      return this.places().filter(place => (place.notable_inhabitants || []).includes(id));
    }

    characterNames(ids) {
      return (ids || []).map(id => this.character(id)).filter(Boolean).map(c => c.name);
    }
  }

  class DistractorSelector {
    constructor(pool) {
      this.pool = pool;
    }

    static rankAndPick(candidates, scoreOf, count, conflicts = (a, b) => a.name === b.name) {
      const ranked = Random.shuffle(candidates)
        .map(item => ({ item, score: scoreOf(item) }))
        .sort((a, b) => b.score - a.score);
      const picked = [];
      for (const { item } of ranked) {
        if (picked.some(other => conflicts(item, other))) continue;
        picked.push(item);
        if (picked.length === count) break;
      }
      return picked;
    }

    characterScore(candidate, target) {
      if (target.house && candidate.house === target.house) return 3;
      if (target.race && candidate.race === target.race) return 2;
      const group = this.pool.raceGroup(target);
      if (group && this.pool.raceGroup(candidate) === group) return 1;
      return 0;
    }

    characters(answer, excludeIds = new Set(), count = OPTION_COUNT - 1) {
      const lockGender = GENDERED.includes(answer.gender);
      const candidates = this.pool.characters().filter(c =>
        c.id !== answer.id &&
        c.name !== answer.name &&
        !excludeIds.has(c.id) &&
        (!lockGender || c.gender === answer.gender)
      );
      return DistractorSelector.rankAndPick(candidates, c => this.characterScore(c, answer), count);
    }

    places(answer, excludeIds = new Set(), count = OPTION_COUNT - 1) {
      const candidates = this.pool.places().filter(p => p.id !== answer.id && p.name !== answer.name && !excludeIds.has(p.id));
      const scoreOf = p => (p.region && p.region === answer.region ? 2 : 0) + (p.kind && p.kind === answer.kind ? 1 : 0);
      return DistractorSelector.rankAndPick(candidates, scoreOf, count);
    }
  }

  class NameMasker {
    static escape(text) {
      return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    static stem(word) {
      return word.length > 4 && /[aeiou]$/i.test(word) ? word.slice(0, -1) : word;
    }

    static pattern(phrase) {
      return phrase
        .split(/\s+/)
        .filter(Boolean)
        .map(word => `${NameMasker.escape(NameMasker.stem(word))}\\p{L}*`)
        .join('\\s+');
    }

    static terms(entity) {
      const names = [entity.name, entity.name_original].filter(Boolean);
      const phrases = [...names, ...(entity.aliases || [])];
      const tokens = names
        .flatMap(name => name.split(/[\s,]+/))
        .filter(word => word.length >= 3 && /^\p{Lu}/u.test(word));
      return [...new Set([...phrases, ...tokens])].sort((a, b) => b.length - a.length);
    }

    static unlink(text, entity, mask) {
      return text.replace(LINK_PATTERN, (match, label, id) => (id === entity.id ? mask : label));
    }

    static mask(text, entity, mask) {
      const unlinked = NameMasker.unlink(text, entity, mask);
      const patterns = NameMasker.terms(entity).map(NameMasker.pattern).filter(Boolean);
      if (patterns.length === 0) return unlinked;
      const namePattern = new RegExp(`(?<!\\p{L})(?:${patterns.join('|')})`, 'gu');
      const escapedMask = NameMasker.escape(mask);
      const repeatedMask = new RegExp(`${escapedMask}(?:\\s+${escapedMask})+`, 'g');
      return unlinked.replace(namePattern, mask).replace(repeatedMask, mask);
    }
  }

  const characterAnswer = entity => ({ id: entity.id, label: entity.name, kind: 'character', gender: entity.gender });
  const placeAnswer = entity => ({ id: entity.id, label: entity.name, kind: 'place' });
  const toOption = entity => ({ id: entity.id, label: entity.name });

  const buildQuestion = ({ key, prompt, answer, distractors, subject = null, extra = {} }) => {
    if (distractors.length < OPTION_COUNT - 1) return null;
    return {
      key,
      prompt,
      subject,
      answer,
      correctId: answer.id,
      options: Random.shuffle([{ id: answer.id, label: answer.label }, ...distractors]),
      ...extra
    };
  };

  class ClassicQuestionGenerator {
    constructor(pool, selector) {
      this.pool = pool;
      this.selector = selector;
      this.archetypes = [
        () => this.parentQuestion('father', 'otac'),
        () => this.parentQuestion('mother', 'majka'),
        () => this.spouseQuestion(),
        () => this.childQuestion(),
        () => this.aliasQuestion(),
        () => this.rulerQuestion(),
        () => this.ruledPlaceQuestion(),
        () => this.lineageQuestion()
      ];
    }

    generate(usedKeys) {
      for (let i = 0; i < MAX_ATTEMPTS; i++) {
        const question = Random.pick(this.archetypes)();
        if (question && !usedKeys.has(question.key)) return question;
      }
      return null;
    }

    relativeQuestion(key, prompt, subject, relative) {
      return buildQuestion({
        key,
        prompt,
        subject: { id: subject.id, label: subject.name },
        answer: characterAnswer(relative),
        distractors: this.selector.characters(relative, this.pool.relativesOf(subject)).map(toOption)
      });
    }

    parentQuestion(field, noun) {
      const subject = Random.pick(this.pool.characters().filter(c => this.pool.character(c[field])));
      if (!subject) return null;
      return this.relativeQuestion(`${field}:${subject.id}`, `Ko je ${noun} lika ${subject.name}?`, subject, this.pool.character(subject[field]));
    }

    spouseQuestion() {
      const subject = Random.pick(this.pool.characters().filter(c => this.pool.character(c.spouse)));
      if (!subject) return null;
      return this.relativeQuestion(`spouse:${subject.id}`, `Ko je bio supružnik lika ${subject.name}?`, subject, this.pool.character(subject.spouse));
    }

    childQuestion() {
      const subject = Random.pick(this.pool.characters().filter(c => (c.children || []).some(id => this.pool.character(id))));
      if (!subject) return null;
      const child = this.pool.character(Random.pick(subject.children.filter(id => this.pool.character(id))));
      return this.relativeQuestion(`child:${subject.id}`, `Ko je od navedenih dete lika ${subject.name}?`, subject, child);
    }

    revealsName(alias, entity) {
      const normalizedAlias = this.pool.normalize(alias);
      return [entity.name, entity.name_original]
        .filter(Boolean)
        .flatMap(name => this.pool.normalize(name).split(/[\s-]+/))
        .some(token => token.length >= 3 && normalizedAlias.includes(token));
    }

    aliasQuestion() {
      const characters = this.pool.characters();
      const owners = new Map();
      characters.forEach(c => {
        [c.name, ...(c.aliases || [])].forEach(name => {
          const key = this.pool.normalize(name);
          if (!owners.has(key)) owners.set(key, new Set());
          owners.get(key).add(c.id);
        });
      });

      const choices = characters.flatMap(c => (c.aliases || [])
        .filter(alias => owners.get(this.pool.normalize(alias)).size === 1 && !this.revealsName(alias, c))
        .map(alias => ({ subject: c, alias })));
      const choice = Random.pick(choices);
      if (!choice) return null;

      const { subject, alias } = choice;
      return buildQuestion({
        key: `alias:${subject.id}`,
        prompt: `Koji lik je nosio titulu ili alijas „${alias}”?`,
        answer: characterAnswer(subject),
        distractors: this.selector.characters(subject, new Set(characters.filter(c => this.revealsName(alias, c)).map(c => c.id))).map(toOption)
      });
    }

    rulerQuestion() {
      const place = Random.pick(this.pool.places().filter(p => (p.rulers || []).some(id => this.pool.character(id))));
      if (!place) return null;
      const ruler = this.pool.character(Random.pick(place.rulers.filter(id => this.pool.character(id))));
      return buildQuestion({
        key: `ruler:${place.id}`,
        prompt: `Ko je bio vladar lokacije ${place.name}?`,
        subject: { id: place.id, label: place.name },
        answer: characterAnswer(ruler),
        distractors: this.selector.characters(ruler, new Set(place.rulers)).map(toOption)
      });
    }

    ruledPlaceQuestion() {
      const subject = Random.pick(this.pool.characters().filter(c => this.pool.placesRuledBy(c.id).length > 0));
      if (!subject) return null;
      const ruled = this.pool.placesRuledBy(subject.id);
      const place = Random.pick(ruled);
      return buildQuestion({
        key: `ruled:${subject.id}`,
        prompt: `Kojim mestom ili kraljevstvom je ${isFemale(subject) ? 'vladala' : 'vladao'} ${subject.name}?`,
        subject: { id: subject.id, label: subject.name },
        answer: placeAnswer(place),
        distractors: this.selector.places(place, new Set(ruled.map(p => p.id))).map(toOption)
      });
    }

    tokensOf(value) {
      return this.pool.normalize(value).split(/[^a-z0-9]+/).filter(Boolean);
    }

    overlaps(a, b) {
      const tokensA = this.tokensOf(a);
      const tokensB = this.tokensOf(b);
      return tokensA.every(t => tokensB.includes(t)) || tokensB.every(t => tokensA.includes(t));
    }

    lineageQuestion() {
      const characters = this.pool.characters();
      const subject = Random.pick(characters.filter(c => c.house || c.race));
      if (!subject) return null;

      const field = subject.house && !this.revealsName(subject.house, subject) ? 'house' : 'race';
      if (!subject[field]) return null;
      const value = subject[field];
      const holders = new Map();
      characters.forEach(c => {
        const candidate = c[field];
        if (!candidate || this.overlaps(candidate, value)) return;
        if (!holders.has(candidate)) holders.set(candidate, []);
        holders.get(candidate).push(c);
      });

      const group = this.pool.raceGroup(subject);
      const scoreOf = candidate => {
        const members = holders.get(candidate);
        if (members.some(c => c.race === subject.race)) return 2;
        if (members.some(c => this.pool.raceGroup(c) === group)) return 1;
        return 0;
      };
      const distractors = DistractorSelector.rankAndPick([...holders.keys()], scoreOf, OPTION_COUNT - 1, (a, b) => this.overlaps(a, b));

      return buildQuestion({
        key: `${field}:${subject.id}`,
        prompt: `Kojoj rasi ili vladarskoj kući pripada ${subject.name}?`,
        subject: { id: subject.id, label: subject.name },
        answer: { id: `label:${value}`, label: value, kind: 'label' },
        distractors: distractors.map(v => ({ id: `label:${v}`, label: v }))
      });
    }
  }

  class TreePuzzleGenerator {
    constructor(pool, selector, treeRepo, FamilyTreeRepository) {
      this.pool = pool;
      this.selector = selector;
      this.treeRepo = treeRepo;
      this.FamilyTreeRepository = FamilyTreeRepository;
    }

    person(id, fallbackName) {
      const entity = this.pool.character(id);
      return { id: id || null, name: entity ? entity.name : fallbackName || '?' };
    }

    spouseOf(union) {
      return union.spouseId || union.spouseName ? this.person(union.spouseId, union.spouseName) : null;
    }

    segments() {
      const { getUnions, getRootNodes } = this.FamilyTreeRepository;
      const segments = [];
      const visit = (node, tree) => {
        getUnions(node).forEach(parentUnion => parentUnion.children.forEach(child => {
          getUnions(child).forEach(childUnion => childUnion.children.forEach(grandchild => {
            segments.push({
              treeName: tree.name,
              siblingIds: childUnion.children.map(c => c.char_id).filter(Boolean),
              rows: [
                { person: this.person(node.char_id, node.name), spouse: this.spouseOf(parentUnion) },
                { person: this.person(child.char_id, child.name), spouse: this.spouseOf(childUnion) },
                { person: this.person(grandchild.char_id, grandchild.name), spouse: null }
              ]
            });
          }));
          visit(child, tree);
        }));
      };
      this.treeRepo.trees.forEach(tree => getRootNodes(tree).forEach(root => visit(root, tree)));
      return segments;
    }

    generate(usedKeys) {
      const segments = this.segments();
      if (segments.length === 0) return null;

      for (let i = 0; i < MAX_ATTEMPTS; i++) {
        const segment = Random.pick(segments);
        const slots = segment.rows.flatMap((row, r) => ['person', 'spouse']
          .filter(role => row[role] && this.pool.character(row[role].id))
          .map(role => ({ r, role, id: row[role].id })));
        const slot = Random.pick(slots);
        if (!slot || usedKeys.has(`tree:${slot.id}`)) continue;

        const answer = this.pool.character(slot.id);
        const excludeIds = new Set(segment.rows.flatMap(row => [row.person.id, row.spouse && row.spouse.id]).filter(Boolean));
        if (slot.r === segment.rows.length - 1) segment.siblingIds.forEach(id => excludeIds.add(id));

        const question = buildQuestion({
          key: `tree:${slot.id}`,
          prompt: 'Ko nedostaje u ovom isečku rodoslova?',
          answer: characterAnswer(answer),
          distractors: this.selector.characters(answer, excludeIds).map(toOption),
          extra: { tree: { name: segment.treeName, rows: segment.rows, hidden: { r: slot.r, role: slot.role } } }
        });
        if (question) return question;
      }
      return null;
    }
  }

  class RiddleGenerator {
    constructor(pool, selector) {
      this.pool = pool;
      this.selector = selector;
    }

    generate(usedKeys) {
      const candidates = Random.shuffle([...this.pool.characters(), ...this.pool.places()]);
      for (const entity of candidates) {
        const key = `riddle:${entity.id}`;
        if (usedKeys.has(key)) continue;

        const isPlace = this.pool.EntityRepository.getType(entity) === 'place';
        const clues = isPlace ? this.placeClues(entity) : this.characterClues(entity);
        if (clues.length < MIN_CLUES) continue;

        const distractors = isPlace ? this.selector.places(entity) : this.selector.characters(entity);
        const question = buildQuestion({
          key,
          prompt: isPlace ? 'Koje sam mesto?' : 'Ko sam ja?',
          answer: isPlace ? placeAnswer(entity) : characterAnswer(entity),
          distractors: distractors.map(toOption),
          extra: { clues: clues.slice(0, CLUE_POINTS.length).map((text, i) => ({ text, points: CLUE_POINTS[i] })) }
        });
        if (question) return question;
      }
      return null;
    }

    characterClues(c) {
      return [this.identityClue(c), this.familyClue(c), this.geographyClue(c), this.storyClue(c, MASK_CHARACTER)]
        .filter(Boolean)
        .map(text => NameMasker.mask(text, c, MASK_CHARACTER));
    }

    placeClues(p) {
      const rulers = this.pool.characterNames(p.rulers);
      const inhabitants = this.pool.characterNames((p.notable_inhabitants || []).filter(id => !(p.rulers || []).includes(id)));
      return [
        p.kind ? `Po vrsti sam ${p.kind.toLowerCase()}${p.region ? `, a nalazim se u oblasti: ${p.region}` : ''}.` : null,
        rulers.length > 0 ? `${rulers.length > 1 ? 'Vladari su mi bili' : 'Vladar mi je bio'} ${listJoin(rulers.slice(0, 3))}.` : null,
        inhabitants.length > 0 ? `Ovde su boravili: ${listJoin(inhabitants.slice(0, 3))}.` : null,
        this.storyClue(p, MASK_PLACE)
      ]
        .filter(Boolean)
        .map(text => NameMasker.mask(text, p, MASK_PLACE));
    }

    identityClue(c) {
      const parts = [];
      if (c.gender === 'muški') parts.push('muškog sam roda');
      if (c.gender === 'ženski') parts.push('ženskog sam roda');
      if (c.race) parts.push(`moja rasa je ${c.race}`);
      if (c.house && !(c.race && this.pool.normalize(c.race).includes(this.pool.normalize(c.house)))) {
        parts.push(`pripadam redu ili kući: ${c.house}`);
      }
      return parts.length > 1 ? `${capitalize(listJoin(parts))}.` : null;
    }

    familyClue(c) {
      const name = id => {
        const entity = this.pool.character(id);
        return entity ? entity.name : null;
      };
      const spouse = this.pool.character(c.spouse);
      const children = (c.children || []).map(id => this.pool.character(id)).filter(Boolean);
      const pieces = [];
      if (name(c.father)) pieces.push(`moj otac je ${name(c.father)}`);
      if (name(c.mother)) pieces.push(`moja majka je ${name(c.mother)}`);
      if (spouse) pieces.push(`${isFemale(spouse) ? 'supruga' : 'suprug'} mi je ${spouse.name}`);
      if (children.length === 1) pieces.push(`${isFemale(children[0]) ? 'kći' : 'sin'} mi je ${children[0].name}`);
      if (children.length > 1) pieces.push(`deca su mi ${listJoin(children.slice(0, 3).map(child => child.name))}`);

      const chosen = Random.sample(pieces, 2).sort((a, b) => pieces.indexOf(a) - pieces.indexOf(b));
      return chosen.length > 0 ? `${capitalize(chosen.join(', a '))}.` : null;
    }

    geographyClue(c) {
      const ruled = this.pool.placesRuledBy(c.id).map(p => p.name);
      const lived = this.pool.placesInhabitedBy(c.id).map(p => p.name).filter(n => !ruled.includes(n));
      const female = isFemale(c);
      if (ruled.length > 0) {
        return `${female ? 'Vladala' : 'Vladao'} sam ${ruled.length > 1 ? 'mestima' : 'mestom'}: ${listJoin(ruled.slice(0, 2))}.`;
      }
      if (lived.length > 0) {
        return `${female ? 'Povezana' : 'Povezan'} sam sa ${lived.length > 1 ? 'mestima' : 'mestom'}: ${listJoin(lived.slice(0, 2))}.`;
      }
      return null;
    }

    storyClue(entity, mask) {
      if (!entity.description) return null;
      const sentences = NameMasker.mask(entity.description, entity, mask)
        .split(/(?<=[.!?…])\s+/u)
        .map((text, index) => ({ text: text.trim(), index }))
        .filter(({ text }) => text.length >= 30 && text.length <= 260);
      const later = sentences.filter(({ index }) => index > 0);
      const choice = Random.pick(later.length > 0 ? later : sentences);
      return choice ? `„${choice.text}”` : null;
    }
  }

  class QuizEngine {
    constructor(core, stats) {
      const pool = new QuizPool(core);
      const selector = new DistractorSelector(pool);
      this.generators = {
        classic: new ClassicQuestionGenerator(pool, selector),
        tree: new TreePuzzleGenerator(pool, selector, core.treeRepo, core.FamilyTreeRepository),
        riddle: new RiddleGenerator(pool, selector)
      };
      this.stats = stats;
      this.round = null;
    }

    startRound(mode, length) {
      const generator = this.generators[mode];
      const usedKeys = new Set();
      const questions = [];
      for (let i = 0; i < length; i++) {
        const question = generator.generate(usedKeys);
        if (!question) break;
        usedKeys.add(question.key);
        questions.push(question);
      }

      this.round = { mode, length, questions, index: 0, correct: 0, points: 0, streak: 0, bestStreak: 0, current: null, result: null };
      this.resetQuestionState();
      return questions.length > 0;
    }

    resetQuestionState() {
      this.round.current = { done: false, correct: false, selectedId: null, eliminated: new Set(), clueIndex: 0, points: 0, lastWrong: false };
    }

    get question() {
      return this.round ? this.round.questions[this.round.index] : null;
    }

    get state() {
      return this.round ? this.round.current : null;
    }

    canRevealClue() {
      const question = this.question;
      const state = this.state;
      return Boolean(question && question.clues && !state.done && state.clueIndex < question.clues.length - 1);
    }

    revealClue() {
      if (!this.canRevealClue()) return;
      this.state.clueIndex += 1;
      this.state.lastWrong = false;
    }

    answer(optionId) {
      const round = this.round;
      const question = this.question;
      const state = this.state;
      if (!question || state.done || state.eliminated.has(optionId)) return;

      const correct = optionId === question.correctId;
      if (!correct && this.canRevealClue()) {
        state.eliminated.add(optionId);
        state.clueIndex += 1;
        state.lastWrong = true;
        return;
      }

      state.done = true;
      state.correct = correct;
      state.selectedId = optionId;
      state.lastWrong = false;
      if (correct) {
        round.correct += 1;
        round.streak += 1;
        round.bestStreak = Math.max(round.bestStreak, round.streak);
        state.points = question.clues ? question.clues[state.clueIndex].points : 0;
        round.points += state.points;
      } else {
        round.streak = 0;
      }
    }

    next() {
      if (!this.state.done) return null;
      this.round.index += 1;
      if (this.round.index >= this.round.questions.length) return this.finish();
      this.resetQuestionState();
      return null;
    }

    finish() {
      const round = this.round;
      const total = round.questions.length;
      const maxPoints = round.mode === 'riddle' ? total * CLUE_POINTS[0] : null;
      const percent = Math.round(maxPoints ? (round.points / maxPoints) * 100 : (round.correct / total) * 100);
      const { stats, isNewBest } = this.stats.record({ correct: round.correct, total, bestStreak: round.bestStreak, percent });
      round.result = {
        mode: round.mode,
        total,
        correct: round.correct,
        points: round.points,
        maxPoints,
        percent,
        bestStreak: round.bestStreak,
        rank: getRank(percent),
        stats,
        isNewBest
      };
      return round.result;
    }
  }

  class QuizView {
    constructor(root, TextParser) {
      this.root = root;
      this.TextParser = TextParser;
    }

    esc(value) {
      return this.TextParser.escapeHTML(String(value));
    }

    render(html, focusSelector = null) {
      this.root.innerHTML = html;
      const target = focusSelector ? this.root.querySelector(focusSelector) : null;
      if (target) target.focus({ preventScroll: true });
    }

    link(id, label) {
      return `<button type="button" class="desc-entity-link" data-action="inspect" data-entity-id="${this.esc(id)}">${this.esc(label)}</button>`;
    }

    stat(label, value) {
      return `<div class="quiz-stat"><dt>${this.esc(label)}</dt><dd>${this.esc(value)}</dd></div>`;
    }

    statsHtml(stats) {
      if (!stats.gamesPlayed) {
        return '<p class="quiz-stats-empty">Još niste odigrali nijednu rundu. Izaberite mod i započnite ispit.</p>';
      }
      const accuracy = stats.totalQuestions ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100) : 0;
      const bestRank = RANKS.find(rank => rank.title === stats.bestRank);
      return `
        <dl class="quiz-stats">
          ${this.stat('Odigrano rundi', stats.gamesPlayed)}
          ${this.stat('Ukupna tačnost', `${accuracy}%`)}
          ${this.stat('Najduži niz', stats.highestStreak)}
          ${this.stat('Najbolji čin', `${bestRank ? bestRank.icon + ' ' : ''}${stats.bestRank} (${stats.bestScorePercent}%)`)}
        </dl>`;
    }

    renderMenu(selection, stats) {
      const modes = Object.entries(MODES).map(([id, mode]) => {
        const active = id === selection.mode;
        return `
          <button type="button" class="quiz-mode${active ? ' active' : ''}" data-quiz="mode" data-value="${id}" aria-pressed="${active}">
            <span class="quiz-mode-icon" aria-hidden="true">${mode.icon}</span>
            <span class="quiz-mode-text">
              <span class="quiz-mode-title">${mode.title}</span>
              <span class="quiz-mode-desc">${mode.description}</span>
            </span>
          </button>`;
      }).join('');

      const lengths = ROUND_LENGTHS.map(n => {
        const active = n === selection.length;
        return `<button type="button" class="pill${active ? ' active' : ''}" data-quiz="length" data-value="${n}" aria-pressed="${active}">${n} pitanja</button>`;
      }).join('');

      this.render(`
        <div class="quiz-menu">
          <div class="quiz-modes" role="group" aria-label="Mod igre">${modes}</div>
          <div class="quiz-lengths" role="group" aria-label="Dužina runde">
            <span class="compact-label">Runda:</span>${lengths}
          </div>
          <button type="button" class="quiz-primary-btn" data-quiz="start">Započni ispit ▶</button>
          ${this.statsHtml(stats)}
        </div>`);
    }

    renderError() {
      this.render(`
        <div class="quiz-result">
          <p class="quiz-stats-empty">Nema dovoljno podataka da se sastave pitanja za ovaj mod.</p>
          <div class="quiz-actions"><button type="button" class="nav-btn" data-quiz="menu">← Meni</button></div>
        </div>`, '[data-quiz="menu"]');
    }

    renderQuestion(round, question, state, canRevealClue) {
      const total = round.questions.length;
      const meter = round.mode === 'riddle' ? `⭐ ${round.points} poena` : `🔥 Niz: ${round.streak}`;
      const body = question.tree ? this.treeHtml(question, state) : question.clues ? this.cluesHtml(question, state) : '';
      const options = question.options.map((option, i) => this.optionHtml(option, i, question, state)).join('');

      this.render(`
        <div class="quiz-progress">
          <span>${MODES[round.mode].icon} Pitanje ${round.index + 1} / ${total}</span>
          <span>${meter}</span>
        </div>
        <progress class="quiz-progress-bar" max="${total}" value="${round.index + (state.done ? 1 : 0)}"></progress>
        ${body}
        <p class="quiz-prompt">${this.esc(question.prompt)}</p>
        <div class="quiz-options">${options}</div>
        <div class="quiz-feedback" role="status">${this.feedbackHtml(question, state)}</div>
        ${this.actionsHtml(round, question, state, canRevealClue)}`,
        state.done ? '[data-quiz="next"]' : null);
    }

    optionHtml(option, index, question, state) {
      const classes = ['quiz-option'];
      const eliminated = state.eliminated.has(option.id);
      if (state.done && option.id === question.correctId) classes.push('is-correct');
      else if (state.done && option.id === state.selectedId) classes.push('is-wrong');
      else if (eliminated) classes.push('is-eliminated');
      const disabled = state.done || eliminated;
      return `
        <button type="button" class="${classes.join(' ')}" data-quiz="answer" data-value="${this.esc(option.id)}"${disabled ? ' disabled' : ''}>
          <span class="quiz-option-key" aria-hidden="true">${OPTION_KEYS[index]}</span>
          <span class="quiz-option-label">${this.esc(option.label)}</span>
        </button>`;
    }

    feedbackHtml(question, state) {
      if (!state.done) {
        return state.lastWrong ? '<span class="quiz-feedback-hint">Nije to. Otkriven je novi trag.</span>' : '';
      }
      const answer = question.answer;
      const answerHtml = answer.kind === 'label' ? `„${this.esc(answer.label)}”` : this.link(answer.id, answer.label);
      const verdict = state.correct
        ? `<strong class="quiz-verdict is-correct">✓ Tačno!</strong>${state.points ? ` +${state.points} poena.` : ''} To je ${answerHtml}.`
        : `<strong class="quiz-verdict is-wrong">✗ Netačno!</strong> Tačan odgovor je ${answerHtml}.`;
      return `${verdict} <span class="quiz-feedback-hint">${this.hintHtml(question)}</span>`;
    }

    hintHtml(question) {
      const answer = question.answer;
      if (answer.kind === 'place') return 'Kliknite na ime da pročitate opis mesta.';
      if (answer.kind === 'character') return `Kliknite na ime da pročitate ${answer.gender === 'ženski' ? 'njenu' : 'njegovu'} biografiju.`;
      return question.subject ? `Više o liku: ${this.link(question.subject.id, question.subject.label)}` : '';
    }

    actionsHtml(round, question, state, canRevealClue) {
      const buttons = [];
      if (canRevealClue) {
        const nextPoints = question.clues[state.clueIndex + 1].points;
        buttons.push(`<button type="button" class="nav-btn" data-quiz="clue">💡 Sledeći trag (${nextPoints} poena)</button>`);
      }
      if (state.done) {
        const isLast = round.index === round.questions.length - 1;
        buttons.push(`<button type="button" class="quiz-primary-btn" data-quiz="next">${isLast ? 'Rezultati 🏁' : 'Dalje →'}</button>`);
      }
      buttons.push('<button type="button" class="nav-btn quiz-quit-btn" data-quiz="menu">Prekini</button>');
      return `<div class="quiz-actions">${buttons.join('')}</div>`;
    }

    treePersonHtml(person, isHidden, state) {
      if (isHidden && !state.done) {
        return '<span class="quiz-tree-person is-missing" aria-label="Nepoznat član">?</span>';
      }
      const classes = `quiz-tree-person${isHidden ? ' is-revealed' : ''}`;
      if (state.done && person.id) {
        return `<button type="button" class="${classes} quiz-tree-link" data-action="inspect" data-entity-id="${this.esc(person.id)}">${this.esc(person.name)}</button>`;
      }
      return `<span class="${classes}">${this.esc(person.name)}</span>`;
    }

    treeHtml(question, state) {
      const { name, rows, hidden } = question.tree;
      const rowsHtml = rows.map((row, r) => {
        const person = this.treePersonHtml(row.person, hidden.r === r && hidden.role === 'person', state);
        const spouse = row.spouse
          ? `<span class="quiz-tree-union" aria-label="u braku sa">⚭</span>${this.treePersonHtml(row.spouse, hidden.r === r && hidden.role === 'spouse', state)}`
          : '';
        return `<div class="quiz-tree-row">${person}${spouse}</div>`;
      }).join('<div class="quiz-tree-arrow" aria-hidden="true">↓</div>');
      return `<div class="quiz-tree"><span class="quiz-tree-name">${this.esc(name)}</span>${rowsHtml}</div>`;
    }

    cluesHtml(question, state) {
      const items = question.clues.map((clue, i) => {
        if (state.done || i <= state.clueIndex) {
          const isNew = !state.done && i === state.clueIndex && i > 0;
          return `<li class="quiz-clue${isNew ? ' is-new' : ''}"><span class="quiz-clue-points">${clue.points}</span><span>${this.esc(clue.text)}</span></li>`;
        }
        return `<li class="quiz-clue is-locked"><span class="quiz-clue-points">${clue.points}</span><span>🔒 Trag ${i + 1}</span></li>`;
      }).join('');
      return `<ol class="quiz-clues">${items}</ol>`;
    }

    renderResult(result) {
      const { rank } = result;
      const score = result.maxPoints
        ? `${result.points} / ${result.maxPoints}`
        : `${result.correct} / ${result.total}`;
      this.render(`
        <div class="quiz-result">
          <div class="quiz-rank-icon" aria-hidden="true">${rank.icon}</div>
          <span class="panel-eyebrow">Vaš čin</span>
          <h3 class="quiz-rank-title">${rank.title}</h3>
          ${rank.subtitle ? `<p class="quiz-rank-subtitle">${rank.subtitle}</p>` : ''}
          <p class="quiz-rank-desc">${rank.description}</p>
          <dl class="quiz-stats">
            ${this.stat(result.maxPoints ? 'Poeni' : 'Tačnih', score)}
            ${this.stat('Uspeh', `${result.percent}%`)}
            ${this.stat('Najduži niz', result.bestStreak)}
          </dl>
          ${result.isNewBest ? '<p class="quiz-new-best">🏆 Novi lični rekord!</p>' : ''}
          <div class="quiz-actions">
            <button type="button" class="quiz-primary-btn" data-quiz="restart">↻ Igraj ponovo</button>
            <button type="button" class="nav-btn" data-quiz="menu">← Meni</button>
          </div>
        </div>`, '[data-quiz="restart"]');
    }
  }

  class QuizController {
    constructor(core, root) {
      this.stats = new QuizStatsService();
      this.engine = new QuizEngine(core, this.stats);
      this.view = new QuizView(root, core.TextParser);
      this.selection = { mode: 'classic', length: 10 };
      this.screen = 'menu';
      root.addEventListener('click', e => this.onClick(e));
    }

    show() {
      if (this.screen === 'menu') this.renderMenu();
    }

    renderMenu() {
      this.screen = 'menu';
      this.view.renderMenu(this.selection, this.stats.get());
    }

    renderQuestion() {
      this.view.renderQuestion(this.engine.round, this.engine.question, this.engine.state, this.engine.canRevealClue());
    }

    startRound() {
      if (!this.engine.startRound(this.selection.mode, this.selection.length)) {
        this.screen = 'error';
        this.view.renderError();
        return;
      }
      this.screen = 'question';
      this.renderQuestion();
    }

    nextQuestion() {
      const result = this.engine.next();
      if (result) {
        this.screen = 'result';
        this.view.renderResult(result);
      } else {
        this.renderQuestion();
      }
    }

    onClick(e) {
      const btn = e.target.closest('[data-quiz]');
      if (!btn || btn.disabled) return;
      const { quiz, value } = btn.dataset;

      if (quiz === 'mode') {
        this.selection.mode = value;
        this.renderMenu();
      } else if (quiz === 'length') {
        this.selection.length = Number(value);
        this.renderMenu();
      } else if (quiz === 'start' || quiz === 'restart') {
        this.startRound();
      } else if (quiz === 'answer') {
        this.engine.answer(value);
        this.renderQuestion();
      } else if (quiz === 'clue') {
        this.engine.revealClue();
        this.renderQuestion();
      } else if (quiz === 'next') {
        this.nextQuestion();
      } else if (quiz === 'menu') {
        this.renderMenu();
      }
    }
  }

  window.TolkienQuiz = { QuizController, QuizEngine, QuizView, QuizStatsService };
})();
