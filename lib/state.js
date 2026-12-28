import { randomUUID } from 'node:crypto';
import { readJsonFile, writeJsonFile } from './util.js';
import { GITHUB_STARS_FILE, STATE_FILE, WATCH_FILE } from './paths.js';

export function defaultState() {
  return {
    version: 1,
    lastRunOutcome: null,
    lastAutoRunDate: null,
    lastAutoRunAt: null,
    lastAutoTriggerDate: null,
    lastAutoTriggerAt: null,
    lastAutoRunError: null,
    lastAutoFailure: null,
    lastAutoAttemptDate: null,
    lastAutoAttemptAt: null,
    autoAttempts: 0,
    lastManualRunAt: null,
    activeRun: null,
    lastFinished: null,
  };
}

export function loadState() {
  const raw = readJsonFile(STATE_FILE, null);
  const src = raw && typeof raw === 'object' ? raw : {};
  const finished = src.lastFinished && typeof src.lastFinished === 'object' ? src.lastFinished : null;
  // Before 0.1.2, lastAutoRunDate was written as soon as the target agent was
  // woken. Migrate that value to the trigger field and derive success from the
  // finish record instead.
  const hasTriggerFields = Object.prototype.hasOwnProperty.call(src, 'lastAutoTriggerDate');
  const legacyTriggerDate = typeof src.lastAutoRunDate === 'string' ? src.lastAutoRunDate : null;
  const legacyTriggerAt = typeof src.lastAutoRunAt === 'string' ? src.lastAutoRunAt : null;
  const successDate = hasTriggerFields
    ? (typeof src.lastAutoRunDate === 'string' ? src.lastAutoRunDate : null)
    : (finished && typeof finished.runDate === 'string' ? finished.runDate : null);
  const successAt = hasTriggerFields
    ? (typeof src.lastAutoRunAt === 'string' ? src.lastAutoRunAt : null)
    : (finished && typeof finished.finishedAt === 'string' ? finished.finishedAt : null);
  const validOutcome =
    src.lastRunOutcome === 'success' || src.lastRunOutcome === 'partial' || src.lastRunOutcome === 'failed'
      ? src.lastRunOutcome
      : null;
  const lastRunOutcome =
    validOutcome ??
    (finished
      ? (finished.outcome === 'partial' ? 'partial' : 'success')
      : (typeof src.lastAutoRunError === 'string' && src.lastAutoRunError ? 'failed' : null));
  return {
    version: 1,
    lastRunOutcome,
    lastAutoRunDate: successDate,
    lastAutoRunAt: successAt,
    lastAutoTriggerDate: hasTriggerFields
      ? (typeof src.lastAutoTriggerDate === 'string' ? src.lastAutoTriggerDate : null)
      : legacyTriggerDate,
    lastAutoTriggerAt: hasTriggerFields
      ? (typeof src.lastAutoTriggerAt === 'string' ? src.lastAutoTriggerAt : null)
      : legacyTriggerAt,
    lastAutoRunError: typeof src.lastAutoRunError === 'string' ? src.lastAutoRunError : null,
    lastAutoFailure:
      src.lastAutoFailure && typeof src.lastAutoFailure === 'object' ? src.lastAutoFailure : null,
    lastAutoAttemptDate: typeof src.lastAutoAttemptDate === 'string' ? src.lastAutoAttemptDate : null,
    lastAutoAttemptAt: typeof src.lastAutoAttemptAt === 'string' ? src.lastAutoAttemptAt : null,
    autoAttempts: Number.isInteger(src.autoAttempts) ? src.autoAttempts : 0,
    lastManualRunAt: typeof src.lastManualRunAt === 'string' ? src.lastManualRunAt : null,
    activeRun: src.activeRun && typeof src.activeRun === 'object' ? src.activeRun : null,
    lastFinished: finished,
  };
}

export function saveState(state) {
  const next = { ...defaultState(), ...state, version: 1 };
  writeJsonFile(STATE_FILE, next);
  return next;
}

export function ensureActiveRun(state, { runDate, reportDate, maxBackfills, version = 0 }) {
  const current = state.activeRun;
  if (
    current &&
    current.runDate === runDate &&
    current.reportDate === reportDate &&
    current.finished !== true
  ) {
    if (!Number.isInteger(current.version) || current.version < 0) {
      current.version = Number.isInteger(version) && version >= 0 ? version : 0;
    }
    return current;
  }
  const run = {
    id: randomUUID(),
    runDate,
    reportDate,
    version: Number.isInteger(version) && version >= 0 ? version : 0,
    startedAt: new Date().toISOString(),
    sourceCalls: { news: 0, github: 0 },
    backfills: 0,
    maxBackfills: Number.isInteger(maxBackfills) ? maxBackfills : 0,
    pendingStars: {},
    projectChecks: null,
    finished: false,
  };
  state.activeRun = run;
  return run;
}

export function defaultWatch() {
  return { version: 1, projects: {} };
}

export function loadWatch() {
  const raw = readJsonFile(WATCH_FILE, null);
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    version: 1,
    projects: src.projects && typeof src.projects === 'object' && !Array.isArray(src.projects) ? src.projects : {},
  };
}

export function saveWatch(data) {
  const next = { version: 1, projects: data?.projects ?? {} };
  writeJsonFile(WATCH_FILE, next);
  return next;
}

export function defaultGithubStars() {
  return { version: 1, stars: {} };
}

export function loadGithubStars() {
  const raw = readJsonFile(GITHUB_STARS_FILE, null);
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    version: 1,
    stars: src.stars && typeof src.stars === 'object' && !Array.isArray(src.stars) ? src.stars : {},
  };
}

export function saveGithubStars(data) {
  const next = { version: 1, stars: data?.stars ?? {} };
  writeJsonFile(GITHUB_STARS_FILE, next);
  return next;
}

export function mergeStars(current, pending, date) {
  const next = { ...(current?.stars ?? {}) };
  for (const [repo, value] of Object.entries(pending ?? {})) {
    const stars = Number(value?.stars ?? value);
    if (!Number.isFinite(stars)) continue;
    next[repo] = { stars, date: value?.date || date };
  }
  return { version: 1, stars: next };
}
