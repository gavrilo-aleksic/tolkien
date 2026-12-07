import {
  SEARCH_SOURCES,
  ALL_SOURCES,
  normalize,
  scoreName,
  searchNames,
  resolveFile,
  loadEntities,
  formatLine
} from './db-lib.mjs';

const USAGE = `Upotreba: node tools/query.mjs <komanda> [argumenti]

  search <upit> [--limit N]   Pretraga po imenu, izvornom imenu i alijasima (kao u app.js, podrazumevano 8)
  get <id> [id...]            Ispiše kompletne unose za zadate id-jeve
  ids [fajl]                  Spisak svih id-jeva (opciono samo iz jednog fajla, npr. items)
  refs <id>                   Gde se id pominje (linkovi, rodbina, stabla, vlasnici...)`;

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
    if (args.length === 0) fail(USAGE);
    get(args).forEach(record => {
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
  default:
    fail(USAGE);
}
