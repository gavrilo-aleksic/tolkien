import { readFileSync } from 'node:fs';

const file = process.argv[2] || 'db/characters.json';
const LINK_PATTERN = /\(([^)]+)\)\[([^\]]+)\]/g;
const ID_PATTERN = /^[a-z0-9_]+$/;
const TYPES = ['character', 'place', 'group'];
const GENDERS = ['muški', 'ženski', 'vanvremenski'];
const SINGLE_RELATIONS = ['father', 'mother', 'spouse'];

const errors = [];
const warnings = [];

const isString = v => typeof v === 'string' && v.trim().length > 0;
const isNullableString = v => v === null || v === undefined || isString(v);
const isStringArray = v => v === undefined || (Array.isArray(v) && v.every(isString));

let entities;
try {
  entities = JSON.parse(readFileSync(file, 'utf-8'));
} catch (e) {
  console.error(`✖ ${file}: ${e.message}`);
  process.exit(1);
}

if (!Array.isArray(entities)) {
  console.error(`✖ ${file}: koren mora biti niz`);
  process.exit(1);
}

const byId = new Map();
entities.forEach((entity, index) => {
  const where = entity && isString(entity.id) ? entity.id : `#${index}`;

  if (!isString(entity.id)) errors.push(`${where}: nedostaje "id"`);
  else if (!ID_PATTERN.test(entity.id)) errors.push(`${where}: "id" sme da sadrži samo a-z, 0-9 i _`);
  else if (byId.has(entity.id)) errors.push(`${where}: duplikat "id"`);
  else byId.set(entity.id, entity);

  if (!isString(entity.name)) errors.push(`${where}: nedostaje "name"`);
  if (!isString(entity.description)) errors.push(`${where}: nedostaje "description"`);
  if (entity.type !== undefined && !TYPES.includes(entity.type)) {
    errors.push(`${where}: nepoznat "type" "${entity.type}"`);
  }
  if (entity.gender != null && !GENDERS.includes(entity.gender)) {
    errors.push(`${where}: nepoznat "gender" "${entity.gender}"`);
  }
  ['name_original', 'race', 'house', ...SINGLE_RELATIONS].forEach(key => {
    if (!isNullableString(entity[key])) errors.push(`${where}: "${key}" mora biti string ili null`);
  });
  ['aliases', 'children'].forEach(key => {
    if (!isStringArray(entity[key])) errors.push(`${where}: "${key}" mora biti niz stringova`);
  });
});

byId.forEach((entity, id) => {
  const relationIds = [
    ...SINGLE_RELATIONS.map(key => [key, entity[key]]),
    ...(entity.children || []).map(childId => ['children', childId])
  ].filter(([, relId]) => relId);

  relationIds.forEach(([key, relId]) => {
    if (relId === id) errors.push(`${id}: "${key}" pokazuje na samog sebe`);
    else if (!byId.has(relId)) warnings.push(`${id}: "${key}" → "${relId}" još ne postoji u bazi`);
  });

  const spouse = byId.get(entity.spouse);
  if (spouse && spouse.spouse !== id) {
    warnings.push(`${id}: supružnik "${entity.spouse}" nema "spouse": "${id}"`);
  }

  (entity.children || []).forEach(childId => {
    const child = byId.get(childId);
    if (child && child.father !== id && child.mother !== id) {
      errors.push(`${id}: dete "${childId}" nema "${id}" kao "father" ili "mother"`);
    }
  });

  ['father', 'mother'].forEach(key => {
    const parent = byId.get(entity[key]);
    if (parent && !(parent.children || []).includes(id)) {
      errors.push(`${id}: roditelj "${entity[key]}" nema "${id}" u "children"`);
    }
  });

  const desc = entity.description || '';

  // Validacija sintakse linkova i zagrada
  if (/\(\(|\)\)|\[\[|\]\]/.test(desc)) {
    errors.push(`${id}: neispravne dvostruke zagrade u opisu (npr. "((", "))", "[[", "]]")`);
  }

  if (/\(\s*\)\[/.test(desc)) {
    errors.push(`${id}: prazan tekst u linku "()[id]"`);
  }

  if (/\]\s*\[/.test(desc)) {
    errors.push(`${id}: neispravna sintaksa uzastopnih uglastih zagrada "][ "`);
  }

  for (const [fullMatch, linkText, linkId] of desc.matchAll(LINK_PATTERN)) {
    if (!linkId || linkId.trim().length === 0) {
      errors.push(`${id}: prazan ID u linku "${fullMatch}"`);
    } else if (!ID_PATTERN.test(linkId)) {
      errors.push(`${id}: neispravan ID linka "${linkId}" u "${fullMatch}"`);
    } else if (!byId.has(linkId)) {
      warnings.push(`${id}: link u opisu → "${linkId}" još ne postoji u bazi`);
    }
  }
});

warnings.forEach(w => console.warn(`⚠ ${w}`));
errors.forEach(e => console.error(`✖ ${e}`));
console.log(`\n${byId.size} entiteta · ${errors.length} grešaka · ${warnings.length} upozorenja`);
process.exit(errors.length > 0 ? 1 : 0);
