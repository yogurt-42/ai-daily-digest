import { randomUUID } from 'node:crypto';
import {
  addDateDays,
  defaultTimeZone,
  isDateString,
  localDateString,
  normalizeRepo,
  readJsonFile,
  writeJsonFile,
} from './util.js';
import { LONG_TERM_FILE, SHORT_TERM_FILE } from './paths.js';

export const EXPIRED_GRACE_DAYS = 3;

function cleanText(value, max = 160) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function weightOf(value, fallback = 1) {
  const n = Number(value);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(3, Math.max(1, n));
}

function kindOf(value) {
  return value === 'project' ? 'project' : value === 'exclude' ? 'exclude' : 'topic';
}

export function normalizeTopicList(list) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    const text = typeof item === 'string' ? cleanText(item) : cleanText(item?.text);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text, weight: weightOf(item?.weight, 1) });
  }
  return out;
}

export function normalizeProjectList(list) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    const repo = normalizeRepo(typeof item === 'string' ? item : item?.repo);
    if (!repo) continue;
    const key = repo.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ repo });
  }
  return out;
}

export function normalizeExcludeList(list) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    const text = cleanText(item);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

export function defaultLongTerm(now = new Date()) {
  return {
    version: 1,
    topics: [],
    excludes: [],
    projects: [],
    updatedAt: now.toISOString(),
  };
}

export function normalizeLongTerm(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    version: 1,
    topics: normalizeTopicList(src.topics),
    excludes: normalizeExcludeList(src.excludes),
    projects: normalizeProjectList(src.projects),
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
  };
}

export function defaultShortTerm(now = new Date()) {
  return {
    version: 1,
    items: [],
    updatedAt: now.toISOString(),
  };
}

function normalizeShortTermItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = raw.kind === 'project' ? 'project' : raw.kind === 'topic' ? 'topic' : '';
  let value = '';
  if (kind === 'project') value = normalizeRepo(raw.value);
  else if (kind === 'topic') value = cleanText(raw.value);
  if (!kind || !value) return null;
  const createdOn = isDateString(raw.createdOn) ? raw.createdOn : new Date().toISOString().slice(0, 10);
  const expiresOn = isDateString(raw.expiresOn) ? raw.expiresOn : createdOn;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `interest_${randomUUID().slice(0, 8)}`,
    kind,
    value,
    weight: weightOf(raw.weight, 1),
    createdOn,
    expiresOn,
    askedOn: isDateString(raw.askedOn) ? raw.askedOn : undefined,
    source: raw.source === 'setup' ? 'setup' : 'user',
  };
}

export function normalizeShortTerm(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const items = [];
  const seen = new Set();
  if (Array.isArray(src.items)) {
    for (const entry of src.items) {
      const item = normalizeShortTermItem(entry);
      if (!item) continue;
      const key = `${item.kind}:${item.value.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
    }
  }
  return {
    version: 1,
    items,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
  };
}

export function loadLongTerm() {
  return normalizeLongTerm(readJsonFile(LONG_TERM_FILE, null));
}

export function saveLongTerm(data, now = new Date()) {
  const next = normalizeLongTerm({ ...data, updatedAt: now.toISOString() });
  writeJsonFile(LONG_TERM_FILE, next);
  return next;
}

export function loadShortTerm() {
  return normalizeShortTerm(readJsonFile(SHORT_TERM_FILE, null));
}

export function saveShortTerm(data, now = new Date()) {
  const next = normalizeShortTerm({ ...data, updatedAt: now.toISOString() });
  writeJsonFile(SHORT_TERM_FILE, next);
  return next;
}

export function replaceLongTerm({ topics, excludes, projects }, now = new Date()) {
  return saveLongTerm(
    {
      topics: normalizeTopicList(topics),
      excludes: normalizeExcludeList(excludes),
      projects: normalizeProjectList(projects),
    },
    now,
  );
}

/** Replace only the long-term lists that the caller supplied. */
export function patchLongTerm({ topics, excludes, projects } = {}, now = new Date()) {
  const current = loadLongTerm();
  if (topics !== undefined) current.topics = normalizeTopicList(topics);
  if (excludes !== undefined) current.excludes = normalizeExcludeList(excludes);
  if (projects !== undefined) current.projects = normalizeProjectList(projects);
  return saveLongTerm(current, now);
}

function findShortTermItem(shortTerm, { id = '', kind = '', value = '' }) {
  if (id) {
    const byId = shortTerm.items.find((item) => item.id === id);
    if (byId) return byId;
  }
  const wantedKind = kindOf(kind);
  const normalizedValue = wantedKind === 'project' ? normalizeRepo(value) : cleanText(value);
  if (!normalizedValue) return null;
  return (
    shortTerm.items.find(
      (item) => item.kind === wantedKind && item.value.toLowerCase() === normalizedValue.toLowerCase(),
    ) || null
  );
}

export function lookupInterest({ scope = 'short-term', kind = 'topic', value = '', id = '' }) {
  if (scope === 'long-term') {
    const data = loadLongTerm();
    const k = kindOf(kind);
    if (k === 'project') {
      const repo = normalizeRepo(value);
      return data.projects.find((item) => item.repo.toLowerCase() === repo.toLowerCase()) || null;
    }
    if (k === 'exclude') {
      const text = cleanText(value).toLowerCase();
      return data.excludes.find((item) => item.toLowerCase() === text) ? { text: value } : null;
    }
    const text = cleanText(value).toLowerCase();
    return data.topics.find((item) => item.text.toLowerCase() === text) || null;
  }
  return findShortTermItem(loadShortTerm(), { id, kind, value });
}

export function addInterest({
  scope = 'short-term',
  kind = 'topic',
  value = '',
  weight,
  days,
  runDate,
  defaultTempDays = 3,
} = {}) {
  const k = kindOf(kind);
  const today = isDateString(runDate) ? runDate : new Date().toISOString().slice(0, 10);
  if (scope === 'long-term') {
    const data = loadLongTerm();
    if (k === 'exclude') {
      const text = cleanText(value);
      if (!text) return { ok: false, code: 'INVALID_VALUE', message: 'exclude needs a topic value' };
      const exists = data.excludes.some((item) => item.toLowerCase() === text.toLowerCase());
      if (!exists) data.excludes.push(text);
      const saved = saveLongTerm(data);
      return { ok: true, scope: 'long-term', kind: 'exclude', value: text, added: !exists, longTerm: saved };
    }
    if (k === 'project') {
      const repo = normalizeRepo(value);
      if (!repo) return { ok: false, code: 'INVALID_VALUE', message: 'project must be a GitHub repository (owner/repo)' };
      const exists = data.projects.some((item) => item.repo.toLowerCase() === repo.toLowerCase());
      if (!exists) data.projects.push({ repo });
      const saved = saveLongTerm(data);
      return { ok: true, scope: 'long-term', kind: 'project', value: repo, added: !exists, longTerm: saved };
    }
    const text = cleanText(value);
    if (!text) return { ok: false, code: 'INVALID_VALUE', message: 'topic needs a value' };
    const existing = data.topics.find((item) => item.text.toLowerCase() === text.toLowerCase());
    if (existing) {
      if (weight !== undefined) existing.weight = weightOf(weight, existing.weight);
    } else {
      data.topics.push({ text, weight: weightOf(weight, 1) });
    }
    const saved = saveLongTerm(data);
    return { ok: true, scope: 'long-term', kind: 'topic', value: text, added: !existing, longTerm: saved };
  }

  if (k === 'exclude') return { ok: false, code: 'INVALID_SCOPE', message: 'exclude only applies to long-term interests' };
  const data = loadShortTerm();
  const current = findShortTermItem(data, { kind: k, value });
  if (current) {
    current.weight = weight ? weightOf(weight, current.weight) : current.weight;
    current.expiresOn = addDateDays(today, Math.max(1, Number(days) || defaultTempDays));
    delete current.askedOn;
    const saved = saveShortTerm(data);
    return { ok: true, scope: 'short-term', kind: k, value: current.value, updated: true, item: current, items: saved.items };
  }
  const normalizedValue = k === 'project' ? normalizeRepo(value) : cleanText(value);
  if (!normalizedValue) {
    return {
      ok: false,
      code: 'INVALID_VALUE',
      message: k === 'project' ? 'project must be a GitHub repository (owner/repo)' : 'topic needs a value',
    };
  }
  const item = {
    id: `interest_${randomUUID().slice(0, 8)}`,
    kind: k,
    value: normalizedValue,
    weight: weightOf(weight, 1),
    createdOn: today,
    expiresOn: addDateDays(today, Math.max(1, Number(days) || defaultTempDays)),
    source: 'user',
  };
  data.items.push(item);
  const saved = saveShortTerm(data);
  return { ok: true, scope: 'short-term', kind: k, value: item.value, added: true, item, items: saved.items };
}

export function removeInterest({ scope = 'short-term', kind = 'topic', value = '', id = '' } = {}) {
  const k = kindOf(kind);
  if (scope === 'long-term') {
    const data = loadLongTerm();
    const before = JSON.stringify(data);
    if (k === 'exclude') {
      const text = cleanText(value).toLowerCase();
      data.excludes = data.excludes.filter((item) => item.toLowerCase() !== text);
    } else if (k === 'project') {
      const repo = normalizeRepo(value).toLowerCase();
      data.projects = data.projects.filter((item) => item.repo.toLowerCase() !== repo);
    } else {
      const text = cleanText(value).toLowerCase();
      data.topics = data.topics.filter((item) => item.text.toLowerCase() !== text);
    }
    const changed = JSON.stringify(data) !== before;
    const saved = saveLongTerm(data);
    return { ok: true, scope: 'long-term', removed: changed, longTerm: saved };
  }
  const data = loadShortTerm();
  const before = data.items.length;
  const item = findShortTermItem(data, { id, kind: k, value });
  if (item) data.items = data.items.filter((entry) => entry.id !== item.id);
  const saved = saveShortTerm(data);
  return {
    ok: true,
    scope: 'short-term',
    removed: item ? before - data.items.length : 0,
    item: item || null,
    items: saved.items,
  };
}

export function setWeight({ scope = 'long-term', kind = 'topic', value = '', weight = 1 } = {}) {
  const w = weightOf(weight, 1);
  if (scope === 'short-term') {
    const data = loadShortTerm();
    const item = findShortTermItem(data, { kind: kindOf(kind), value });
    if (!item) return { ok: false, code: 'NOT_FOUND', message: 'temporary interest not found' };
    item.weight = w;
    const saved = saveShortTerm(data);
    return { ok: true, scope: 'short-term', item, items: saved.items };
  }
  return addInterest({ scope: 'long-term', kind, value, weight: w });
}

export function renewInterest({ id = '', value = '', kind = 'topic', days, runDate, defaultTempDays = 3 } = {}) {
  const today = isDateString(runDate) ? runDate : new Date().toISOString().slice(0, 10);
  const data = loadShortTerm();
  const item = findShortTermItem(data, { id, kind, value });
  if (!item) return { ok: false, code: 'NOT_FOUND', message: 'temporary interest not found' };
  const addDays = Math.max(1, Number(days) || defaultTempDays);
  const base = item.expiresOn < today ? today : item.expiresOn;
  item.expiresOn = addDateDays(base, addDays);
  delete item.askedOn;
  const saved = saveShortTerm(data);
  return { ok: true, item, items: saved.items };
}

export function promoteInterest({ id = '', value = '', kind = 'topic' } = {}) {
  const data = loadShortTerm();
  const item = findShortTermItem(data, { id, kind, value });
  if (!item) return { ok: false, code: 'NOT_FOUND', message: 'temporary interest not found' };
  const promoted = addInterest({
    scope: 'long-term',
    kind: item.kind,
    value: item.value,
    weight: item.weight,
  });
  if (!promoted.ok) return promoted;
  data.items = data.items.filter((entry) => entry.id !== item.id);
  const saved = saveShortTerm(data);
  return { ok: true, item, promoted, items: saved.items };
}

export function listInterests(runDate = localDateString(new Date(), defaultTimeZone())) {
  const longTerm = loadLongTerm();
  const shortTerm = loadShortTerm();
  const active = shortTerm.items.filter((item) => item.expiresOn >= runDate);
  const expired = shortTerm.items.filter((item) => item.expiresOn < runDate);
  return { longTerm, shortTerm: { active, expired, all: shortTerm.items } };
}

/**
 * Mark expired temporary interests as asked and eventually forget those the
 * user never renewed. No silent promotion to a permanent interest.
 */
export function collectExpiredInterests(runDate) {
  const data = loadShortTerm();
  const active = [];
  const expired = [];
  const forgotten = [];
  const current = isDateString(runDate) ? runDate : new Date().toISOString().slice(0, 10);
  const keep = [];
  for (const item of data.items) {
    if (item.expiresOn >= current) {
      active.push(item);
      keep.push(item);
      continue;
    }
    if (item.askedOn && current > addDateDays(item.askedOn, EXPIRED_GRACE_DAYS)) {
      forgotten.push(item);
      continue;
    }
    if (!item.askedOn) item.askedOn = current;
    expired.push(item);
    keep.push(item);
  }
  const changed = forgotten.length > 0 || expired.some((item) => item.askedOn === current);
  if (changed) {
    data.items = keep;
    saveShortTerm(data);
  }
  return { active, expired, forgotten };
}

export function getLongTermSummary() {
  return loadLongTerm();
}
