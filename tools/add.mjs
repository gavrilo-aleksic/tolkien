import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  ROOT_DIR,
  ALL_SOURCES,
  SEARCH_SOURCES,
  searchNames,
  resolveFile,
  readDb,
  writeDb,
  formatLine,
  toPlainText
} from './db-lib.mjs';

const ID_PATTERN = /^[a-z0-9_]+$/;
const CHARACTERS = 'characters.json';
const LOCATIONS = 'locations.json';
const KINGDOM = 'Kraljevstvo';
const SENTENCE_BREAK = /(?<=[.!?…])\s+(?=[\p{Lu}„"(])/u;

const SCHEMAS = {
  'characters.json': {
    id: undefined, name: undefined, name_original: null, aliases: [], race: null, house: null, gender: null,
    father: null, mother: null, spouse: null, children: [], description: undefined, warnings: undefined
  },
  'races.json': {
    id: undefined, name: undefined, name_original: null, aliases: [], description: undefined, warnings: undefined
  },
  'locations.json': {
    id: undefined, name: undefined, name_original: null, aliases: [], type: null, region: null, rulers: [],
    notable_inhabitants: [], description: undefined, warnings: undefined, coordinates: undefined
  },
  'items.json': {
    id: undefined, name: undefined, name_original: null, aliases: [], type: null, description: undefined,
    maker: null, notable_owners: [], warnings: undefined
  }
};

const USAGE = `Upotreba:
  node tools/add.mjs <characters|races|locations|items> [--force] [--dry-run] <<'EOF' ... EOF
  node tools/add.mjs --update [--dry-run] <<'EOF' ... EOF
  node tools/add.mjs replace [--dry-run] <<'EOF' ... EOF

Na ulazu (stdin) je JSON objekat ili niz objekata.

  <baza>         Dodaje nove unose u zadatu bazu. Odbija ako id već postoji ili ako se ime/alijas poklapa sa postojećim unosom.
  --update       Menja postojeće unose po id-ju, u bilo kojoj bazi (bazu ne moraš da navodiš).
                 Poslata polja ZAMENJUJU postojeća (nizove šalji kompletne).
  replace        Zamenjuje tačan deo teksta: { "id": "...", "field": "description", "old": "...", "new": "..." }.
                 "field" je podrazumevano "description". Odbija ako se "old" ne pojavljuje tačno jednom.
  --force        Dodaje unos i kada se ime poklapa sa postojećim (samo za različite entitete istog imena).
  --dry-run      Prikazuje šta bi se promenilo, bez upisa.

Za likove skript sam ažurira recipročne veze (children kod roditelja, father/mother kod dece, spouse kod supružnika).
Za svaki novi ili izmenjeni opis ispisuje broj rečenica i znakova.
Na kraju pokreće tools/validate.mjs. Ako validacija padne, sve izmene se poništavaju.`;

const fail = message => {
  console.error(message);
  process.exit(1);
};

const args = process.argv.slice(2);
const flags = new Set(args.filter(arg => arg.startsWith('--')));
const positional = args.filter(arg => !arg.startsWith('--'));
const unknownFlags = [...flags].filter(flag => !['--update', '--force', '--dry-run'].includes(flag));

const isReplace = positional[0] === 'replace';
const isUpdate = flags.has('--update');
const isForce = flags.has('--force');
const isDryRun = flags.has('--dry-run');
const target = isReplace ? null : resolveFile(positional[0]);

const isValidCall =
  unknownFlags.length === 0 &&
  positional.length <= 1 &&
  !(isReplace && (isUpdate || isForce)) &&
  (isReplace || (positional[0] ? Boolean(target && SCHEMAS[target]) : isUpdate));

if (!isValidCall) fail(USAGE);

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf-8'));
} catch (e) {
  fail(`✖ Ulaz nije validan JSON: ${e.message}`);
}
const entries = Array.isArray(input) ? input : [input];

const databases = new Map(ALL_SOURCES.map(file => [file, readDb(file)]));
const originals = new Map([...databases].map(([file, data]) => [file, JSON.stringify(data)]));
const targetDb = databases.get(target);
const characters = databases.get(CHARACTERS);
const findIn = (file, id) => databases.get(file).find(entity => entity.id === id);
const findAnywhere = id => {
  for (const [file, data] of databases) {
    const entity = data.find(e => e.id === id);
    if (entity) return { file, entity };
  }
  return null;
};

const log = [];
const conflicts = [];
const touched = new Set();
const described = new Map();

const buildNew = entry => {
  const schema = SCHEMAS[target];
  const built = {};
  Object.entries(schema).forEach(([key, fallback]) => {
    if (entry[key] !== undefined) built[key] = entry[key];
    else if (fallback !== undefined) built[key] = Array.isArray(fallback) ? [] : fallback;
  });
  Object.keys(entry).forEach(key => {
    if (!(key in built)) built[key] = entry[key];
  });
  return built;
};

const findNameMatches = entity => {
  const names = new Set(searchNames(entity));
  return SEARCH_SOURCES.flatMap(file =>
    databases.get(file)
      .filter(other => other.id !== entity.id && searchNames(other).some(name => names.has(name)))
      .map(other => ({ file, entity: other }))
  );
};

const addUnique = (list, value) => (list.includes(value) ? list : [...list, value]);
const spouseList = value => (Array.isArray(value) ? value : [value]).filter(Boolean);
const toSpouseValue = list => (list.length === 0 ? null : list.length === 1 ? list[0] : list);
const formatSpouse = value => JSON.stringify(toSpouseValue(spouseList(value)));

const syncRelations = (before, after) => {
  const { id } = after;

  ['father', 'mother'].forEach(key => {
    if (before[key] && before[key] !== after[key]) {
      const oldParent = findIn(CHARACTERS, before[key]);
      if (oldParent && (oldParent.children || []).includes(id)) {
        oldParent.children = oldParent.children.filter(childId => childId !== id);
        log.push(`↔ ${oldParent.id}.children − ${id}`);
        touched.add(oldParent.id);
      }
    }
    const parent = after[key] && findIn(CHARACTERS, after[key]);
    if (parent && !(parent.children || []).includes(id)) {
      parent.children = addUnique(parent.children || [], id);
      log.push(`↔ ${parent.id}.children + ${id}`);
      touched.add(parent.id);
    }
  });

  const afterChildren = after.children || [];
  (before.children || []).filter(childId => !afterChildren.includes(childId)).forEach(childId => {
    const child = findIn(CHARACTERS, childId);
    ['father', 'mother'].forEach(key => {
      if (child && child[key] === id) {
        child[key] = null;
        log.push(`↔ ${child.id}.${key} = null`);
        touched.add(child.id);
      }
    });
  });

  afterChildren.forEach(childId => {
    const child = findIn(CHARACTERS, childId);
    if (!child || child.father === id || child.mother === id) return;
    const preferred = after.gender === 'muški' ? 'father' : after.gender === 'ženski' ? 'mother' : null;
    const slot = preferred || (!child.father ? 'father' : !child.mother ? 'mother' : null);
    if (slot && !child[slot]) {
      child[slot] = id;
      log.push(`↔ ${child.id}.${slot} = ${id}`);
      touched.add(child.id);
    } else {
      conflicts.push(`${child.id}: već ima ${slot || 'oba roditelja'} = "${child[slot] || `${child.father}, ${child.mother}`}", a ${id} ga navodi kao dete`);
    }
  });

  const afterSpouses = spouseList(after.spouse);
  spouseList(before.spouse).filter(spouseId => !afterSpouses.includes(spouseId)).forEach(spouseId => {
    const oldSpouse = findIn(CHARACTERS, spouseId);
    if (oldSpouse && spouseList(oldSpouse.spouse).includes(id)) {
      oldSpouse.spouse = toSpouseValue(spouseList(oldSpouse.spouse).filter(otherId => otherId !== id));
      log.push(`↔ ${oldSpouse.id}.spouse = ${formatSpouse(oldSpouse.spouse)}`);
      touched.add(oldSpouse.id);
    }
  });
  afterSpouses.forEach(spouseId => {
    const spouse = findIn(CHARACTERS, spouseId);
    if (!spouse || spouseList(spouse.spouse).includes(id)) return;
    if (!spouse.spouse) {
      spouse.spouse = id;
      log.push(`↔ ${spouse.id}.spouse = ${id}`);
      touched.add(spouse.id);
    } else {
      conflicts.push(`${spouse.id}: već ima spouse = ${formatSpouse(spouse.spouse)}, nije promenjeno (ako je ${id} drugi supružnik, pošalji ${spouse.id} preko --update sa nizom "spouse")`);
    }
  });
};

const syncIncoming = entity => {
  const { id } = entity;
  characters.filter(other => other.id !== id).forEach(other => {
    if ((other.father === id || other.mother === id) && !(entity.children || []).includes(other.id)) {
      entity.children = addUnique(entity.children || [], other.id);
      log.push(`↔ ${id}.children + ${other.id}`);
      touched.add(other.id);
    }
    if ((other.children || []).includes(id) && entity.father !== other.id && entity.mother !== other.id) {
      const slot = other.gender === 'ženski' ? 'mother' : 'father';
      if (!entity[slot]) {
        entity[slot] = other.id;
        log.push(`↔ ${id}.${slot} = ${other.id}`);
        touched.add(other.id);
      } else {
        conflicts.push(`${other.id} navodi ${id} kao dete, a ${id} već ima ${slot} = "${entity[slot]}"`);
      }
    }
    if (spouseList(other.spouse).includes(id) && !entity.spouse) {
      entity.spouse = other.id;
      log.push(`↔ ${id}.spouse = ${other.id}`);
      touched.add(other.id);
    }
  });
};

const problems = [];

entries.forEach((entry, index) => {
  const label = entry && entry.id ? entry.id : `unos #${index + 1}`;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return problems.push(`${label}: unos mora biti JSON objekat`);
  if (typeof entry.id !== 'string' || !ID_PATTERN.test(entry.id)) return problems.push(`${label}: "id" sme da sadrži samo a-z, 0-9 i _`);

  const found = findAnywhere(entry.id);

  if (isReplace) {
    const field = entry.field || 'description';
    if (!found) return problems.push(`${entry.id}: ne postoji u bazama`);
    if (!SCHEMAS[found.file]) return problems.push(`${entry.id}: nalazi se u ${found.file}, koji se ne menja ovim alatom`);
    if (typeof found.entity[field] !== 'string') return problems.push(`${entry.id}: polje "${field}" nije tekst`);
    if (typeof entry.old !== 'string' || !entry.old) return problems.push(`${entry.id}: nedostaje "old"`);
    if (typeof entry.new !== 'string') return problems.push(`${entry.id}: nedostaje "new"`);
    const count = found.entity[field].split(entry.old).length - 1;
    if (count !== 1) {
      return problems.push(`${entry.id}: tekst "${entry.old}" se u "${field}" pojavljuje ${count} puta (mora tačno jednom; ${count === 0 ? 'proveri tačan tekst preko get' : 'proširi "old" okolnim rečima'})`);
    }
    found.entity[field] = found.entity[field].replace(entry.old, () => entry.new);
    log.push(`~ ${entry.id}.${field}: "${entry.old}" → "${entry.new}"`);
    touched.add(entry.id);
    if (field === 'description') described.set(entry.id, { file: found.file, isNew: false });
    return;
  }

  if (isUpdate) {
    if (!found) return problems.push(`${entry.id}: ne postoji, za novi unos pokreni bez --update`);
    if (target && found.file !== target) return problems.push(`${entry.id}: nalazi se u ${found.file}, ne u ${target}`);
    if (!SCHEMAS[found.file]) return problems.push(`${entry.id}: nalazi se u ${found.file}, koji se ne menja ovim alatom`);
    const before = structuredClone(found.entity);
    const changed = Object.keys(entry).filter(key => JSON.stringify(found.entity[key]) !== JSON.stringify(entry[key]));
    Object.assign(found.entity, entry);
    log.push(`~ ${entry.id} (${found.file}): ${changed.length ? changed.join(', ') : 'bez promena'}`);
    touched.add(entry.id);
    if (changed.includes('description')) described.set(entry.id, { file: found.file, isNew: false });
    if (found.file === CHARACTERS) syncRelations(before, found.entity);
    return;
  }

  if (found) return problems.push(`${entry.id}: već postoji u ${found.file}, za izmenu koristi --update`);
  if (typeof entry.name !== 'string' || !entry.name.trim()) return problems.push(`${entry.id}: nedostaje "name"`);
  if (typeof entry.description !== 'string' || !entry.description.trim()) return problems.push(`${entry.id}: nedostaje "description"`);

  const matches = findNameMatches(entry);
  if (matches.length > 0 && !isForce) {
    return problems.push(
      `${entry.id}: ime ili alijas se poklapa sa postojećim unosom (proveri da nije isti entitet; ako jeste, koristi --update, ako nije, --force):\n` +
      matches.map(match => `    ${formatLine(match)}`).join('\n')
    );
  }

  const built = buildNew(entry);
  targetDb.push(built);
  log.push(`+ ${built.id} (${target})`);
  touched.add(built.id);
  described.set(built.id, { file: target, isNew: true });
  if (target === CHARACTERS) {
    syncIncoming(built);
    syncRelations({}, built);
  }
});

if (problems.length > 0) fail(`${problems.map(p => `✖ ${p}`).join('\n')}\n\nNišta nije upisano.`);

const describeLength = (id, { file, isNew }) => {
  const entity = findAnywhere(id).entity;
  const plain = toPlainText(entity.description).trim();
  const sentences = plain.split(SENTENCE_BREAK).filter(part => part.trim()).length;
  const stats = `${sentences} rečenica, ${plain.length} znakova`;
  const isKingdom = file === LOCATIONS && entity.type === KINGDOM;
  const rule =
    file === CHARACTERS ? { max: 10, hint: 'lik: do 7-10 rečenica' } :
    isKingdom ? { min: 8, minChars: 1000, hint: 'Kraljevstvo: 8-10 rečenica, oko 1000-1200 znakova' } :
    file === LOCATIONS ? { min: 3, max: 5, hint: 'lokacija: 3-5 rečenica' } :
    null;
  if (!rule) return `ℹ ${id}: ${stats}`;
  const tooShort = (rule.min && sentences < rule.min) || (rule.minChars && plain.length < rule.minChars);
  const tooLong = isNew && rule.max && sentences > rule.max;
  return `${tooShort || tooLong ? '⚠ dužina' : 'ℹ'} ${id}: ${stats} (${rule.hint})`;
};

const lengthLines = [...described].map(([id, info]) => describeLength(id, info));

const changedFiles = [...databases].filter(([file, data]) => JSON.stringify(data) !== originals.get(file)).map(([file]) => file);

log.forEach(line => console.log(line));
conflicts.forEach(line => console.log(`⚠ konflikt: ${line}`));
lengthLines.forEach(line => console.log(line));

if (isDryRun) {
  [...touched].forEach(id => console.log(`\n// ${findAnywhere(id).file}\n${JSON.stringify(findAnywhere(id).entity, null, 2)}`));
  console.log('\n(--dry-run) Ništa nije upisano.');
  process.exit(0);
}

changedFiles.forEach(file => writeDb(file, databases.get(file)));

const validation = spawnSync(process.execPath, [join(ROOT_DIR, 'tools', 'validate.mjs')], { cwd: ROOT_DIR, encoding: 'utf-8' });
const output = `${validation.stdout}${validation.stderr}`.split('\n');
const mentionsTouched = line => [...touched].some(id => new RegExp(`(^|[^a-z0-9_])${id}([^a-z0-9_]|$)`).test(line));
const errorLines = output.filter(line => line.startsWith('✖'));
const warningLines = output.filter(line => line.startsWith('⚠') && mentionsTouched(line));

if (validation.status !== 0) {
  changedFiles.forEach(file => writeDb(file, JSON.parse(originals.get(file))));
  fail(`\n${errorLines.join('\n')}\n\n✖ Validacija nije prošla. Sve izmene su poništene, ispravi unos i pokreni ponovo.`);
}

console.log(`\nUpisano: ${changedFiles.join(', ') || 'ništa'}`);
console.log(warningLines.length ? `Upozorenja za ove unose:\n${warningLines.join('\n')}` : 'Validacija: 0 grešaka, nema novih upozorenja za ove unose.');
