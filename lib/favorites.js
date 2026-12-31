import fs from 'node:fs';
import path from 'node:path';
import { readArchive } from './archive.js';
import { ARCHIVE_DIR, PLUGIN_HOME, reportPath } from './paths.js';
import {
  canonicalUrl,
  charLength,
  isDateString,
  normalizeRepo,
  readJsonFile,
  readTextFile,
  sha1,
  writeJsonFile,
} from './util.js';

export const MAX_FAVORITE_NOTE_CHARS = 4000;

export class FavoriteError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function favoritesFile() {
  return path.join(PLUGIN_HOME, 'favorites.json');
}

function cleanSource(value) {
  const date = String(value?.date ?? '');
  const version = Number(value?.version ?? 0);
  if (!isDateString(date) || !Number.isInteger(version) || version < 0) return null;
  return { date, version };
}

function requireSource(date, version) {
  const source = cleanSource({ date, version });
  if (!source) {
    throw new FavoriteError(
      'ai-digest/invalid-favorite-source',
      'Expected a valid report date and non-negative version.',
    );
  }
  return source;
}

function sourceKey(source) {
  return `${source.date}#${source.version}`;
}

function isHttpUrl(value) {
  try {
    const url = new URL(String(value ?? '').trim());
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function favoriteId(kind, value) {
  if (kind === 'project') {
    const repo = normalizeRepo(value);
    return repo ? `project:${sha1(`project:${repo.toLowerCase()}`)}` : '';
  }
  if (!isHttpUrl(value)) return '';
  const url = canonicalUrl(value);
  return url ? `news:${sha1(`news:${url}`)}` : '';
}

function itemsFromArchive(archive) {
  if (!archive) return [];
  const news = archive.news.map((item) => ({
    id: favoriteId('news', item.url),
    kind: 'news',
    title: item.title,
    url: item.url,
    source: item.source || '',
    summary: item.summary || '',
  })).filter((item) => item.id);
  const projects = archive.projects.map((repo) => ({
    id: favoriteId('project', repo),
    kind: 'project',
    title: repo,
    repo,
    url: `https://github.com/${repo}`,
    source: 'GitHub',
    summary: '',
  })).filter((item) => item.id);
  return [...news, ...projects];
}

function normalizeSearchContexts(value) {
  const out = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [key, text] of Object.entries(value)) {
    if (!/^\d{4}-\d{2}-\d{2}#\d+$/.test(key) || typeof text !== 'string' || !text.trim()) continue;
    out[key] = text;
  }
  return out;
}

function normalizeFavorite(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !isHttpUrl(raw.url)) return null;
  const primarySource = cleanSource(raw.primarySource);
  if (!primarySource || !['news', 'project'].includes(raw.kind)) return null;
  const sources = [];
  const seen = new Set();
  for (const value of Array.isArray(raw.sources) ? raw.sources : [primarySource]) {
    const source = cleanSource(value);
    if (!source || seen.has(sourceKey(source))) continue;
    seen.add(sourceKey(source));
    sources.push(source);
  }
  if (!sources.some((source) => sourceKey(source) === sourceKey(primarySource))) {
    sources.unshift(primarySource);
  }
  return {
    id: raw.id,
    kind: raw.kind,
    title: String(raw.title ?? ''),
    url: String(raw.url ?? ''),
    source: String(raw.source ?? ''),
    summary: String(raw.summary ?? ''),
    ...(raw.repo ? { repo: String(raw.repo) } : {}),
    note: String(raw.note ?? ''),
    primarySource,
    sources,
    searchContexts: normalizeSearchContexts(raw.searchContexts),
    favoritedAt: String(raw.favoritedAt ?? ''),
    updatedAt: String(raw.updatedAt ?? ''),
  };
}

function readFavorites() {
  const raw = readJsonFile(favoritesFile(), null);
  const items = Array.isArray(raw?.items) ? raw.items : [];
  return items.map(normalizeFavorite).filter(Boolean);
}

function writeFavorites(items, now = new Date()) {
  writeJsonFile(favoritesFile(), {
    version: 1,
    updatedAt: now.toISOString(),
    items,
  });
}

function allArchiveSources() {
  let names;
  try {
    names = fs.readdirSync(ARCHIVE_DIR);
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    const match = /^(\d{4}-\d{2}-\d{2})(?:-(\d+))?\.json$/.exec(name);
    if (!match) continue;
    const date = match[1];
    const version = match[2] ? Number(match[2]) : 0;
    const archive = readArchive(date, version);
    if (archive) {
      out.push({
        date,
        version,
        archive,
        report: readTextFile(reportPath(date, version), ''),
      });
    }
  }
  return out;
}

function reportItemContext(report, candidate) {
  const lines = String(report ?? '').split(/\r?\n/);
  let start = lines.findIndex((line) => {
    if (candidate.kind === 'project') return candidate.repo && line.includes(candidate.repo);
    return line.includes(`**${candidate.title}**`) || (candidate.url && line.includes(candidate.url));
  });
  if (start < 0) return '';
  if (start > 0 && !/^\s*\d+\.\s+/.test(lines[start]) && /^\s*\d+\.\s+/.test(lines[start - 1])) {
    start -= 1;
  }
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^\s*\d+\.\s+/.test(line) || /^\s*#{1,3}\s+/.test(line)) {
      end = index;
      break;
    }
    if (candidate.kind === 'project' && /^\s*-\s+/.test(line)) {
      end = index;
      break;
    }
    // Numbered items keep their indented source/evaluation lines only.
    // An unindented non-empty line starts the report-level trailing text.
    if (line.trim() && !/^\s/.test(line)) {
      end = index;
      break;
    }
  }
  return lines.slice(start, end).join('\n').trim();
}

// Reconcile lazily so favorites never sit on the report-generation critical path.
// This also discovers appearances that predate the first favorite action and
// backfills item-only report context for favorites saved before context search.
function reconcileSources(items, now = new Date()) {
  const byId = new Map(items.map((item) => [item.id, item]));
  let changed = false;
  for (const { date, version, archive, report } of allArchiveSources()) {
    const source = { date, version };
    const key = sourceKey(source);
    for (const candidate of itemsFromArchive(archive)) {
      const favorite = byId.get(candidate.id);
      if (!favorite) continue;
      if (!favorite.sources.some((entry) => sourceKey(entry) === key)) {
        favorite.sources.push(source);
        favorite.updatedAt = now.toISOString();
        changed = true;
      }
      if (!favorite.searchContexts[key]) {
        const context = reportItemContext(report, candidate);
        if (context) {
          favorite.searchContexts[key] = context;
          favorite.updatedAt = now.toISOString();
          changed = true;
        }
      }
    }
  }
  return changed;
}

export function reportFavoriteItems(date, version) {
  const favoriteIds = new Set(readFavorites().map((item) => item.id));
  return itemsFromArchive(readArchive(date, version)).map((item) => ({
    ...item,
    favorited: favoriteIds.has(item.id),
  }));
}

function favoriteSearchText(item) {
  return [
    item.title,
    item.summary,
    item.note,
    ...Object.values(item.searchContexts || {}),
  ].join('\n').normalize('NFKC').toLowerCase();
}

export function listFavorites({ query = '', order = 'desc' } = {}) {
  const items = readFavorites();
  if (reconcileSources(items)) writeFavorites(items);
  const terms = String(query ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const direction = order === 'asc' ? 1 : -1;
  return items
    .filter((item) => {
      if (!terms.length) return true;
      const haystack = favoriteSearchText(item);
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => direction * (
      a.primarySource.date.localeCompare(b.primarySource.date) ||
      a.favoritedAt.localeCompare(b.favoritedAt) ||
      a.title.localeCompare(b.title)
    ));
}

export function addFavorite({ date, version, id, now = new Date() }) {
  const primarySource = requireSource(date, version);
  if (!id) {
    throw new FavoriteError(
      'ai-digest/invalid-favorite-item',
      'Expected a valid HTTP(S) report item.',
    );
  }
  const candidate = itemsFromArchive(readArchive(primarySource.date, primarySource.version))
    .find((item) => item.id === id);
  if (!candidate) {
    throw new FavoriteError('ai-digest/favorite-item-not-found', 'Report item not found.', 404);
  }
  const items = readFavorites();
  reconcileSources(items, now);
  let favorite = items.find((item) => item.id === id);
  const created = !favorite;
  if (!favorite) {
    const timestamp = now.toISOString();
    favorite = {
      ...candidate,
      note: '',
      primarySource,
      sources: [primarySource],
      searchContexts: {},
      favoritedAt: timestamp,
      updatedAt: timestamp,
    };
    items.push(favorite);
    reconcileSources(items, now);
  }
  writeFavorites(items, now);
  return { favorite, created };
}

export function removeFavorite(id, now = new Date()) {
  const items = readFavorites();
  const remaining = items.filter((item) => item.id !== id);
  if (remaining.length === items.length) {
    throw new FavoriteError('ai-digest/favorite-not-found', 'Favorite not found.', 404);
  }
  writeFavorites(remaining, now);
  return { removed: true };
}

export function updateFavoriteNote(id, note, now = new Date()) {
  if (typeof note !== 'string') {
    throw new FavoriteError('ai-digest/invalid-favorite-note', 'Expected note to be a string.');
  }
  const normalized = note.replace(/\r\n?/g, '\n').trim();
  if (charLength(normalized) > MAX_FAVORITE_NOTE_CHARS) {
    throw new FavoriteError(
      'ai-digest/favorite-note-too-long',
      `Note is limited to ${MAX_FAVORITE_NOTE_CHARS} characters.`,
      413,
    );
  }
  const items = readFavorites();
  const favorite = items.find((item) => item.id === id);
  if (!favorite) {
    throw new FavoriteError('ai-digest/favorite-not-found', 'Favorite not found.', 404);
  }
  favorite.note = normalized;
  favorite.updatedAt = now.toISOString();
  writeFavorites(items, now);
  return favorite;
}
