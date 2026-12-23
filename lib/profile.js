import { PROFILE_FILE } from './paths.js';
import {
  defaultTimeZone,
  isValidTimeZone,
  normalizeScheduleTime,
  readJsonFile,
  writeJsonFile,
} from './util.js';

export const RELEVANCE_LEVELS = ['any', 'related', 'strong'];

export class ConfigError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ConfigError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new ConfigError(code, message);
}

export function defaultSettings() {
  return {
    newsMin: 4,
    newsMax: 6,
    maxChars: 1100,
    maxBackfills: 2,
    dedupeDays: 3,
    retentionDays: 10,
    relevance: 'related',
    defaultTempDays: 3,
    askInterests: true,
    includeGithub: true,
    evaluationVoice: {
      mode: 'inherit',
      text: '',
    },
    schedule: {
      enabled: true,
      time: '08:30:00',
      timeZone: defaultTimeZone(),
    },
    targetSessionId: '',
  };
}

export function defaultProfile(now = new Date()) {
  const iso = now.toISOString();
  return {
    version: 1,
    setupComplete: false,
    user: { about: '', language: '' },
    settings: defaultSettings(),
    createdAt: iso,
    updatedAt: iso,
  };
}

function intOr(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeSettings(raw) {
  const d = defaultSettings();
  const src = raw && typeof raw === 'object' ? raw : {};
  const scheduleSrc = src.schedule && typeof src.schedule === 'object' ? src.schedule : {};
  let newsMin = intOr(src.newsMin, d.newsMin, 1, 20);
  let newsMax = intOr(src.newsMax, d.newsMax, 1, 30);
  if (newsMin > newsMax) [newsMin, newsMax] = [newsMax, newsMin];
  const retentionDays = intOr(src.retentionDays, d.retentionDays, 1, 365);
  const dedupeDays = Math.min(intOr(src.dedupeDays, d.dedupeDays, 0, 60), retentionDays);
  const voiceSrc = src.evaluationVoice && typeof src.evaluationVoice === 'object' ? src.evaluationVoice : {};
  const voiceMode = voiceSrc.mode === 'custom' || voiceSrc.mode === 'inherit' ? voiceSrc.mode : d.evaluationVoice.mode;
  const voiceText = typeof voiceSrc.text === 'string' ? voiceSrc.text.trim().slice(0, 2000) : '';
  return {
    newsMin,
    newsMax,
    maxChars: intOr(src.maxChars, d.maxChars, 200, 20000),
    maxBackfills: intOr(src.maxBackfills, d.maxBackfills, 0, 10),
    dedupeDays,
    retentionDays,
    relevance: RELEVANCE_LEVELS.includes(src.relevance) ? src.relevance : d.relevance,
    defaultTempDays: intOr(src.defaultTempDays, d.defaultTempDays, 1, 30),
    askInterests: typeof src.askInterests === 'boolean' ? src.askInterests : d.askInterests,
    includeGithub: typeof src.includeGithub === 'boolean' ? src.includeGithub : d.includeGithub,
    evaluationVoice: voiceMode === 'custom' && voiceText ? { mode: 'custom', text: voiceText } : { mode: 'inherit', text: '' },
    schedule: {
      enabled: typeof scheduleSrc.enabled === 'boolean' ? scheduleSrc.enabled : d.schedule.enabled,
      time: normalizeScheduleTime(scheduleSrc.time) || d.schedule.time,
      timeZone: isValidTimeZone(scheduleSrc.timeZone) ? scheduleSrc.timeZone : d.schedule.timeZone,
    },
    targetSessionId: typeof src.targetSessionId === 'string' ? src.targetSessionId.trim() : '',
  };
}

function normalizeProfile(raw) {
  const d = defaultProfile();
  const src = raw && typeof raw === 'object' ? raw : {};
  const user = src.user && typeof src.user === 'object' ? src.user : {};
  return {
    version: 1,
    setupComplete: src.setupComplete === true,
    user: {
      about: typeof user.about === 'string' ? user.about.trim().slice(0, 4000) : '',
      language: typeof user.language === 'string' ? user.language.trim().slice(0, 40) : '',
    },
    settings: normalizeSettings(src.settings),
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : d.createdAt,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : d.updatedAt,
  };
}

export function loadProfile() {
  return normalizeProfile(readJsonFile(PROFILE_FILE, null));
}

export function saveProfile(profile, now = new Date()) {
  const next = normalizeProfile({
    ...profile,
    updatedAt: now.toISOString(),
  });
  writeJsonFile(PROFILE_FILE, next);
  return next;
}

export function isConfigured(profile) {
  return profile?.setupComplete === true && Boolean(profile?.settings?.targetSessionId);
}

export function setTargetSession(profile, sessionId) {
  const next = normalizeProfile(profile);
  next.settings.targetSessionId = String(sessionId ?? '').trim();
  return next;
}

function requireInt(value, name, min, max) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    fail('INVALID_SETTING', `${name} must be an integer between ${min} and ${max}.`);
  }
  return n;
}

function requireBool(value, name) {
  if (typeof value !== 'boolean') fail('INVALID_SETTING', `${name} must be true or false.`);
  return value;
}

/**
 * Merge a structured configuration patch into the profile.
 *
 * The patch is intentionally narrow: prose fields (topics/excludes/projects)
 * are written by the preference store, not here. This function owns
 * operational settings and the setup completion flag.
 */
export function applyConfigPatch(profile, patch, { sessionId = '', complete = true } = {}) {
  const next = normalizeProfile(profile);
  const src = patch && typeof patch === 'object' ? patch : {};
  const userPatch = src.user && typeof src.user === 'object' ? src.user : {};
  const s = src.settings && typeof src.settings === 'object' ? src.settings : {};

  if (userPatch.about !== undefined) {
    if (typeof userPatch.about !== 'string') fail('INVALID_SETTING', 'user.about must be a string.');
    next.user.about = userPatch.about.trim().slice(0, 4000);
  }
  if (userPatch.language !== undefined) {
    if (typeof userPatch.language !== 'string') fail('INVALID_SETTING', 'user.language must be a string.');
    next.user.language = userPatch.language.trim().slice(0, 40);
  }

  if (s.newsMin !== undefined) next.settings.newsMin = requireInt(s.newsMin, 'newsMin', 1, 20);
  if (s.newsMax !== undefined) next.settings.newsMax = requireInt(s.newsMax, 'newsMax', 1, 30);
  if (s.maxChars !== undefined) next.settings.maxChars = requireInt(s.maxChars, 'maxChars', 200, 20000);
  if (s.maxBackfills !== undefined) next.settings.maxBackfills = requireInt(s.maxBackfills, 'maxBackfills', 0, 10);
  if (s.dedupeDays !== undefined) next.settings.dedupeDays = requireInt(s.dedupeDays, 'dedupeDays', 0, 60);
  if (s.retentionDays !== undefined) next.settings.retentionDays = requireInt(s.retentionDays, 'retentionDays', 1, 365);
  if (s.defaultTempDays !== undefined) next.settings.defaultTempDays = requireInt(s.defaultTempDays, 'defaultTempDays', 1, 30);
  if (s.relevance !== undefined) {
    if (!RELEVANCE_LEVELS.includes(s.relevance)) {
      fail('INVALID_SETTING', `relevance must be one of: ${RELEVANCE_LEVELS.join(', ')}.`);
    }
    next.settings.relevance = s.relevance;
  }
  if (s.askInterests !== undefined) next.settings.askInterests = requireBool(s.askInterests, 'askInterests');
  if (s.includeGithub !== undefined) next.settings.includeGithub = requireBool(s.includeGithub, 'includeGithub');
  if (s.evaluationVoice !== undefined) {
    if (!s.evaluationVoice || typeof s.evaluationVoice !== 'object') {
      fail('INVALID_SETTING', 'evaluationVoice must be an object with mode and text.');
    }
    const voice = s.evaluationVoice;
    const mode = voice.mode === undefined ? 'inherit' : voice.mode;
    if (mode !== 'inherit' && mode !== 'custom') {
      fail('INVALID_SETTING', 'evaluationVoice.mode must be inherit or custom.');
    }
    if (voice.text !== undefined && typeof voice.text !== 'string') {
      fail('INVALID_SETTING', 'evaluationVoice.text must be a string.');
    }
    const text = String(voice.text ?? '').trim().slice(0, 2000);
    if (mode === 'custom' && !text) {
      fail('INVALID_SETTING', 'evaluationVoice.text is required when evaluationVoice.mode is custom.');
    }
    next.settings.evaluationVoice = { mode, text: mode === 'custom' ? text : '' };
  }
  if (s.schedule !== undefined) {
    if (!s.schedule || typeof s.schedule !== 'object') fail('INVALID_SETTING', 'schedule must be an object.');
    if (s.schedule.enabled !== undefined) next.settings.schedule.enabled = requireBool(s.schedule.enabled, 'schedule.enabled');
    if (s.schedule.time !== undefined) {
      const normalized = normalizeScheduleTime(s.schedule.time);
      if (!normalized) fail('INVALID_SETTING', 'schedule.time must look like HH:MM or HH:MM:SS.');
      next.settings.schedule.time = normalized;
    }
    if (s.schedule.timeZone !== undefined) {
      if (!isValidTimeZone(s.schedule.timeZone)) fail('INVALID_SETTING', 'schedule.timeZone must be a valid IANA timezone.');
      next.settings.schedule.timeZone = s.schedule.timeZone;
    }
  }

  if (next.settings.newsMin > next.settings.newsMax) {
    fail('INVALID_SETTING', 'newsMin must not be greater than newsMax.');
  }
  if (next.settings.dedupeDays > next.settings.retentionDays) {
    fail('INVALID_SETTING', 'retentionDays must be at least dedupeDays.');
  }

  if (complete && sessionId) next.settings.targetSessionId = String(sessionId).trim();
  if (complete && !next.settings.targetSessionId) {
    fail('TARGET_REQUIRED', 'No target conversation: run /digest setup inside the conversation that should receive the digest.');
  }

  const wasSetup = profile?.setupComplete === true;
  next.setupComplete = wasSetup || complete === true;
  next.updatedAt = new Date().toISOString();
  return { profile: next, wasSetup };
}

export function normalizedSettings(profile) {
  return normalizeSettings(profile?.settings);
}
