import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DB_DIR = join(ROOT_DIR, 'db');
export const SEARCH_SOURCES = ['characters.json', 'races.json', 'locations.json', 'items.json'];
export const ALL_SOURCES = [...SEARCH_SOURCES, 'family_trees.json', 'maps.json'];

export const normalize = str => {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'dj')
    .trim();
};

export const scoreName = (name, query) => {
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(' ' + query)) return 2;
  if (name.includes(query)) return 3;
  return Infinity;
};

export const searchNames = entity =>
  [entity.name, entity.name_original, ...(entity.aliases || [])].filter(Boolean).map(normalize);

export const resolveFile = name => {
  if (!name) return null;
  const file = name.endsWith('.json') ? name : `${name}.json`;
  return ALL_SOURCES.includes(file) ? file : null;
};

export const readDb = file => JSON.parse(readFileSync(join(DB_DIR, file), 'utf-8'));

export const writeDb = (file, data) => writeFileSync(join(DB_DIR, file), JSON.stringify(data, null, 2));

export const loadEntities = files =>
  files.flatMap(file => readDb(file).map(entity => ({ file, entity })));

export const formatLine = ({ file, entity }) => {
  const original = entity.name_original ? ` (${entity.name_original})` : '';
  return `${entity.id.padEnd(28)} ${file.replace('.json', '').padEnd(12)} ${entity.name}${original}`;
};

export const LINK_PATTERN = /\(([^)]+)\)\[([^\]]+)\]/g;

export const toPlainText = text => (text || '').replace(LINK_PATTERN, '$1');

export const normalizeWithMap = text => {
  let normalized = '';
  const origins = [];
  [...text].forEach((char, index) => {
    const part = normalize(char) || (char.trim() ? '' : ' ');
    normalized += part;
    for (let i = 0; i < part.length; i++) origins.push(index);
  });
  return { normalized, origins };
};
