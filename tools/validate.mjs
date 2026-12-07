import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const LINK_PATTERN = /\(([^)]+)\)\[([^\]]+)\]/g;
const ID_PATTERN = /^[a-z0-9_]+$/;
const LOCATION_TYPES = ['Kraljevstvo', 'Grad', 'Tvrđava', 'Reka', 'Planina', 'Šuma', 'Ostrvo', 'Regija', 'Znamenitost'];
const ITEM_TYPES = ['Prsten', 'Oružje', 'Mač', 'Dragulj', 'Artefakt', 'Ogrlica', 'Oklop', 'Brod', 'Relikvija', 'Knjiga', 'Predmet'];
const CHARACTER_TYPES = ['character', 'place', 'group'];
const GENDERS = ['muški', 'ženski', 'vanvremenski'];
const SINGLE_RELATIONS = ['father', 'mother'];

const errors = [];
const warnings = [];

const isString = v => typeof v === 'string' && v.trim().length > 0;
const isNullableString = v => v === null || v === undefined || isString(v);
const isStringArray = v => v === undefined || (Array.isArray(v) && v.every(isString));
const toSpouseList = v => (Array.isArray(v) ? v : [v]).filter(Boolean);

// Odredi fajlove za validaciju: argumenti komandne linije ili svi .json iz db/
let filesToValidate = process.argv.slice(2);

if (filesToValidate.length === 0) {
  const dbDir = 'db';
  if (existsSync(dbDir)) {
    filesToValidate = readdirSync(dbDir)
      .filter(f => f.endsWith('.json'))
      .map(f => join(dbDir, f));
  } else if (existsSync('characters.json')) {
    filesToValidate = ['characters.json'];
  }
}

if (filesToValidate.length === 0) {
  console.error('✖ Nije pronađena baza za validaciju (očekivan folder db/ sa .json fajlovima)');
  process.exit(1);
}

// 1. Učitaj sve baze i izgradi globalni indeks poznatih entiteta
const databases = new Map();
const allKnownIds = new Map(); // id -> sourceFile

filesToValidate.forEach(filePath => {
  try {
    const raw = readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) {
      errors.push(`${filePath}: koren mora biti JSON niz`);
      return;
    }
    databases.set(filePath, data);

    data.forEach((entity, index) => {
      const where = entity && isString(entity.id) ? entity.id : `${filePath}#${index}`;
      if (!isString(entity.id)) {
        errors.push(`${where}: nedostaje "id"`);
      } else if (!ID_PATTERN.test(entity.id)) {
        errors.push(`${where}: "id" sme da sadrži samo a-z, 0-9 i _`);
      } else if (allKnownIds.has(entity.id)) {
        errors.push(`${entity.id}: duplikat "id" (pronađen u "${allKnownIds.get(entity.id)}" i "${filePath}")`);
      } else {
        allKnownIds.set(entity.id, filePath);
      }
    });
  } catch (e) {
    errors.push(`${filePath}: nevalidan JSON (${e.message})`);
  }
});

// 2. Detaljna validacija svakog entiteta
databases.forEach((entities, filePath) => {
  const isCharacterDb = filePath.includes('characters');

  entities.forEach((entity, index) => {
    const id = entity && isString(entity.id) ? entity.id : `${filePath}#${index}`;

    if (!isString(entity.name)) errors.push(`${id}: nedostaje "name"`);
    if (!isString(entity.description)) errors.push(`${id}: nedostaje "description"`);

    const isLocationDb = filePath.includes('locations');
    const isItemDb = filePath.includes('items');

    if (entity.type !== undefined) {
      const allowedTypes = isLocationDb ? LOCATION_TYPES : (isItemDb ? ITEM_TYPES : CHARACTER_TYPES);
      if (!allowedTypes.includes(entity.type)) {
        errors.push(`${id}: nepoznat "type" "${entity.type}"`);
      }
    }

    if (entity.gender != null && !GENDERS.includes(entity.gender)) {
      errors.push(`${id}: nepoznat "gender" "${entity.gender}"`);
    }

    ['name_original', 'race', 'house', 'creator', 'maker', ...SINGLE_RELATIONS].forEach(key => {
      if (!isNullableString(entity[key])) errors.push(`${id}: "${key}" mora biti string ili null`);
    });

    if (!isNullableString(entity.spouse) && !(Array.isArray(entity.spouse) && entity.spouse.every(isString))) {
      errors.push(`${id}: "spouse" mora biti string, niz stringova ili null`);
    }

    ['aliases', 'children', 'warnings', 'rulers', 'notable_inhabitants', 'owners', 'notable_owners'].forEach(key => {
      if (!isStringArray(entity[key])) errors.push(`${id}: "${key}" mora biti niz stringova`);
    });

    // Validacija rodbinskih veza (samo za karaktere)
    if (isCharacterDb) {
      const relationIds = [
        ...SINGLE_RELATIONS.map(key => [key, entity[key]]),
        ...toSpouseList(entity.spouse).map(spouseId => ['spouse', spouseId]),
        ...(entity.children || []).map(childId => ['children', childId])
      ].filter(([, relId]) => relId);

      relationIds.forEach(([key, relId]) => {
        if (relId === id) {
          errors.push(`${id}: "${key}" pokazuje na samog sebe`);
        } else if (!allKnownIds.has(relId)) {
          warnings.push(`${id}: "${key}" → "${relId}" još ne postoji u bazama`);
        }
      });

      // Recipročni supružnik
      toSpouseList(entity.spouse).forEach(spouseId => {
        const spouseObj = entities.find(e => e.id === spouseId);
        if (spouseObj && !toSpouseList(spouseObj.spouse).includes(id)) {
          warnings.push(`${id}: supružnik "${spouseId}" nema "${id}" u "spouse"`);
        }
      });

      // Recipročna deca
      (entity.children || []).forEach(childId => {
        const child = entities.find(e => e.id === childId);
        if (child && child.father !== id && child.mother !== id) {
          errors.push(`${id}: dete "${childId}" nema "${id}" kao "father" ili "mother"`);
        }
      });

      // Recipročni roditelji
      ['father', 'mother'].forEach(key => {
        if (entity[key]) {
          const parent = entities.find(e => e.id === entity[key]);
          if (parent && !(parent.children || []).includes(id)) {
            errors.push(`${id}: roditelj "${entity[key]}" nema "${id}" u "children"`);
          }
        }
      });
    }

    // Validacija stabla (samo za family_trees)
    if (filePath.includes('family_trees')) {
      const validateTreeNode = (node, context) => {
        if (!node) return;
        if (node.char_id && !allKnownIds.has(node.char_id)) {
          warnings.push(`${id} (${context}): char_id "${node.char_id}" još ne postoji u bazi likova`);
        }
        if (node.spouse_id && !allKnownIds.has(node.spouse_id)) {
          warnings.push(`${id} (${context}): spouse_id "${node.spouse_id}" još ne postoji u bazi likova`);
        }
        (node.spouses || []).forEach((sp, idx) => {
          if (sp.spouse_id && !allKnownIds.has(sp.spouse_id)) {
            warnings.push(`${id} (${context}): spouse_id "${sp.spouse_id}" još ne postoji u bazi likova`);
          }
          (sp.children || []).forEach(child => validateTreeNode(child, `dete od ${sp.name || 'supružnika'}`));
        });
        (node.children || []).forEach(child => validateTreeNode(child, `dete od ${node.name || id}`));
      };

      if (entity.root) validateTreeNode(entity.root, 'koren');
      (entity.branches || []).forEach((branch, idx) => validateTreeNode(branch, `grana #${idx + 1}`));
    }

    // Validacija teksta opisa i linkova (važi za sve baze)
    const desc = entity.description || '';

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
      } else if (!allKnownIds.has(linkId)) {
        warnings.push(`${id}: link u opisu → "${linkId}" još ne postoji u bazama`);
      }
    }
  });
});

// Ispis rezultata
warnings.forEach(w => console.warn(`⚠ ${w}`));
errors.forEach(e => console.error(`✖ ${e}`));

const summary = Array.from(databases.entries())
  .map(([path, list]) => `${path} (${list.length})`)
  .join(', ');

console.log(`\nProvereno: ${summary}`);
console.log(`Ukupno: ${allKnownIds.size} entiteta · ${errors.length} grešaka · ${warnings.length} upozorenja`);

process.exit(errors.length > 0 ? 1 : 0);
