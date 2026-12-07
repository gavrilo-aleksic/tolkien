import {
  SEARCH_SOURCES,
  ALL_SOURCES,
  normalize,
  scoreName,
  searchNames,
  resolveFile,
  loadEntities,
  formatLine,
  toPlainText,
  normalizeWithMap
} from './db-lib.mjs';

const USAGE = `Upotreba: node tools/query.mjs <komanda> [argumenti]

  search <upit> [--limit N]   Pretraga po imenu, izvornom imenu i alijasima (kao u app.js, podrazumevano 8)
  get <id> [id...] [--json]   Ispiše kompletne unose za zadate id-jeve (--json: čist JSON niz, bez komentara)
  ids [fajl]                  Spisak svih id-jeva (opciono samo iz jednog fajla, npr. items)
  refs <id>                   Gde se id pominje (linkovi, rodbina, stabla, vlasnici...)
  text <izraz> [--limit N]    Pretraga teksta opisa (kako je neko ime već napisano), podrazumevano 20
  coords <map_id>             Sve lokacije sa pinom na mapi i njihove koordinate (x, y)`;

const search = (query, limit) => {
  const normQ = normalize(query);
  if (!normQ) return [];
  return loadEntities(SEARCH_SOURCES)
    .map(record => {
      const { entity } = record;
      const score = searchNames(entity).reduce(
        (min, name, i) => Math.min(min, scoreName(name, normQ) * 2 + (i === 0 ? 0 : 1)),
        Infinity
      );
      return { ...record, score };
    })
    .filter(record => record.score !== Infinity)
    .sort((a, b) => a.score - b.score || a.entity.name.localeCompare(b.entity.name, 'sr'))
    .slice(0, limit);
};

const get = ids => {
  const byId = new Map(loadEntities(ALL_SOURCES).map(record => [record.entity.id, record]));
  return ids.map(id => byId.get(id) || { id, missing: true });
};

const SNIPPET_RADIUS = 50;

const textSearch = (phrase, limit) => {
  const needle = normalize(phrase);
  if (!needle) return [];
  return loadEntities(ALL_SOURCES)
    .map(record => {
      const plain = toPlainText(record.entity.description);
      const { normalized, origins } = normalizeWithMap(plain);
      const first = normalized.indexOf(needle);
      if (first === -1) return null;
      const count = normalized.split(needle).length - 1;
      const start = origins[first];
      const end = origins[first + needle.length - 1] + 1;
      const from = Math.max(0, start - SNIPPET_RADIUS);
      const to = Math.min(plain.length, end + SNIPPET_RADIUS);
      const snippet = `${from > 0 ? '…' : ''}${plain.slice(from, to)}${to < plain.length ? '…' : ''}`;
      return { ...record, snippet, count };
    })
    .filter(Boolean)
    .slice(0, limit);
};

const coords = mapId =>
  loadEntities(ALL_SOURCES)
    .filter(({ entity }) => entity.coordinates && entity.coordinates.map_id === mapId)
    .sort((a, b) => a.entity.coordinates.y - b.entity.coordinates.y || a.entity.coordinates.x - b.entity.coordinates.x);

const findRefs = (id, value, path, hits) => {
  if (typeof value === 'string') {
    if (value === id || value.includes(`)[${id}]`)) hits.push(path);
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => findRefs(id, item, `${path}[${i}]`, hits));
  } else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => {
      if (key !== 'id') findRefs(id, item, path ? `${path}.${key}` : key, hits);
    });
  }
  return hits;
};

const refs = id =>
  loadEntities(ALL_SOURCES)
    .map(record => ({ ...record, paths: findRefs(id, record.entity, '', []) }))
    .filter(record => record.paths.length > 0);

const takeOption = (args, name, fallback) => {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  const [, value] = args.splice(index, 2);
  return Number(value) || fallback;
};

const fail = message => {
  console.error(message);
  process.exit(1);
};

const takeFlag = (args, name) => {
  const index = args.indexOf(name);
  if (index === -1) return false;
  args.splice(index, 1);
  return true;
};

const [command, ...args] = process.argv.slice(2);

switch (command) {
  case 'search': {
    const limit = takeOption(args, '--limit', 8);
    const query = args.join(' ');
    if (!query) fail(USAGE);
    const results = search(query, limit);
    console.log(results.length ? results.map(formatLine).join('\n') : 'Nema pronađenih rezultata.');
    break;
  }
  case 'get': {
    const asJson = takeFlag(args, '--json');
    if (args.length === 0) fail(USAGE);
    const records = get(args);
    if (asJson) {
      records.filter(record => record.missing).forEach(record => console.error(`✖ ${record.id}: ne postoji u bazi`));
      console.log(JSON.stringify(records.filter(record => !record.missing).map(record => record.entity), null, 2));
      break;
    }
    records.forEach(record => {
      if (record.missing) console.log(`✖ ${record.id}: ne postoji u bazi`);
      else console.log(`// ${record.file}\n${JSON.stringify(record.entity, null, 2)}`);
    });
    break;
  }
  case 'ids': {
    const file = resolveFile(args[0]);
    if (args[0] && !file) fail(`Nepoznat fajl: ${args[0]}`);
    console.log(loadEntities(file ? [file] : ALL_SOURCES).map(formatLine).join('\n'));
    break;
  }
  case 'refs': {
    if (!args[0]) fail(USAGE);
    const results = refs(args[0]);
    console.log(
      results.length
        ? results.map(record => `${formatLine(record)}\n    ${record.paths.join(', ')}`).join('\n')
        : 'Nema referenci.'
    );
    break;
  }
  case 'text': {
    const limit = takeOption(args, '--limit', 20);
    const phrase = args.join(' ');
    if (!phrase) fail(USAGE);
    const results = textSearch(phrase, limit);
    console.log(
      results.length
        ? results.map(record => `${formatLine(record)}${record.count > 1 ? ` (×${record.count})` : ''}\n    ${record.snippet}`).join('\n')
        : 'Nema pronađenih rezultata.'
    );
    break;
  }
  case 'coords': {
    if (!args[0]) fail(USAGE);
    const maps = loadEntities(['maps.json']).map(({ entity }) => entity.id);
    if (!maps.includes(args[0])) fail(`Nepoznata mapa: ${args[0]} (postoje: ${maps.join(', ')})`);
    console.log(
      coords(args[0])
        .map(({ entity }) => `${entity.id.padEnd(28)} x ${String(entity.coordinates.x).padStart(5)}  y ${String(entity.coordinates.y).padStart(5)}  ${entity.name}`)
        .join('\n')
    );
    break;
  }
  default:
    fail(USAGE);
}
