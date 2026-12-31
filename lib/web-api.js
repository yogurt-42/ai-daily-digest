import fs from 'node:fs';
import {
  addDateDays,
  charLength,
  localDateString,
  localTimeString,
  normalizeScheduleTime,
} from './util.js';
import { REPORTS_DIR, reportPath } from './paths.js';
import { isConfigured, loadProfile } from './profile.js';
import { listInterests } from './preferences.js';
import { loadState } from './state.js';
import { readArchive } from './archive.js';
import {
  FavoriteError,
  addFavorite,
  listFavorites,
  removeFavorite,
  reportFavoriteItems,
  updateFavoriteNote,
} from './favorites.js';

export function nextRunInfo(profile, now = new Date()) {
  const schedule = profile?.settings?.schedule;
  if (!schedule?.enabled) return null;
  const timeZone = schedule.timeZone || 'UTC';
  const normalized = normalizeScheduleTime(schedule.time) || schedule.time;
  const runDate = localDateString(now, timeZone);
  const localTime = localTimeString(now, timeZone);
  const date = localTime < normalized ? runDate : addDateDays(runDate, 1);
  return {
    date,
    time: String(normalized).slice(0, 5),
    timeZone,
    dayOffset: date === runDate ? 0 : 1,
  };
}

export function listReports(limit = 10, state = loadState(), options = {}) {
  const includeLatestBody = options?.includeLatestBody !== false;
  let names;
  try {
    names = fs.readdirSync(REPORTS_DIR);
  } catch {
    return [];
  }
  const max = Math.max(1, Math.min(365, Number.isInteger(limit) ? limit : 10));
  const filesByDate = names
    .map((name) => {
      const match = /^(\d{4}-\d{2}-\d{2})(?:-(\d+))?\.md$/.exec(name);
      if (!match) return null;
      return { date: match[1], version: match[2] ? Number(match[2]) : 0 };
    })
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date) || b.version - a.version);
  const dates = [...new Set(filesByDate.map((file) => file.date))].slice(0, max);
  const dateSet = new Set(dates);
  const files = filesByDate.filter((file) => dateSet.has(file.date));

  const reports = [];
  for (const { date, version } of files) {
    const file = reportPath(date, version);
    let report;
    try {
      report = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const finished =
      state.lastFinished?.reportDate === date &&
      (state.lastFinished.version ?? 0) === version
        ? state.lastFinished
        : null;
    const archive = readArchive(date, version);
    let fallbackTime = null;
    try {
      fallbackTime = fs.statSync(file).mtime.toISOString();
    } catch {
      /* a missing stat must not hide an existing report */
    }
    const latest = reports.length === 0;
    reports.push({
      date,
      version,
      ...(latest && includeLatestBody ? { report } : {}),
      chars: charLength(report),
      newsCount: finished?.newsCount ?? archive?.news.length ?? null,
      projectCount: finished?.projectCount ?? archive?.projects.length ?? null,
      generatedAt: finished?.finishedAt || fallbackTime,
      items: reportFavoriteItems(date, version),
    });
  }
  return reports;
}

export function readReportBody(date, version = 0) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? ''))) return null;
  if (!Number.isInteger(version) || version < 0) return null;
  try {
    return fs.readFileSync(reportPath(date, version), 'utf8');
  } catch {
    return null;
  }
}

export function buildOverview({ now = new Date() } = {}) {
  const profile = loadProfile();
  const state = loadState();
  const timeZone = profile.settings.schedule.timeZone || 'UTC';
  const runDate = localDateString(now, timeZone);
  const interests = listInterests(runDate);
  const reports = listReports(profile.settings.retentionDays, state);
  const settings = profile.settings;

  return {
    generatedAt: now.toISOString(),
    configured: isConfigured(profile),
    setupComplete: profile.setupComplete === true,
    user: {
      about: profile.user.about || '',
      language: profile.user.language || 'zh',
    },
    settings: {
      schedule: settings.schedule,
      newsMin: settings.newsMin,
      newsMax: settings.newsMax,
      maxChars: settings.maxChars,
      maxBackfills: settings.maxBackfills,
      dedupeDays: settings.dedupeDays,
      retentionDays: settings.retentionDays,
      relevance: settings.relevance,
      defaultTempDays: settings.defaultTempDays,
      askInterests: settings.askInterests,
      includeGithub: settings.includeGithub,
      evaluationVoice: settings.evaluationVoice,
    },
    runtime: {
      runDate,
      lastAutoRunDate: state.lastAutoRunDate,
      lastAutoRunAt: state.lastAutoRunAt,
      lastAutoRunError: state.lastAutoRunError,
      lastRunOutcome: state.lastRunOutcome,
      lastAutoFailure: state.lastAutoFailure,
      lastFinished: state.lastFinished,
      running: Boolean(state.activeRun && state.activeRun.finished !== true),
      nextRun: nextRunInfo(profile, now),
    },
    interests: {
      longTerm: interests.longTerm,
      temporary: interests.shortTerm,
    },
    reports,
  };
}

function jsonResponse(payload, status = 200) {
  return Response.json(payload, {
    status,
    headers: { 'cache-control': 'no-store' },
  });
}

function failureResponse(code, message, status = 500) {
  return jsonResponse({ ok: false, error: { code, message } }, status);
}

async function requestJson(request) {
  try {
    const payload = await request.json();
    return payload && typeof payload === 'object' ? payload : {};
  } catch {
    throw new FavoriteError('ai-digest/invalid-request', 'Expected a JSON request body.');
  }
}

function favoriteRoute(handler) {
  return async (request) => {
    try {
      const payload = await requestJson(request);
      return jsonResponse({ ok: true, value: await handler(payload) });
    } catch (err) {
      if (err instanceof FavoriteError) {
        return failureResponse(err.code, err.message, err.status);
      }
      return failureResponse('ai-digest/favorites-failed', String(err?.message ?? err));
    }
  };
}

export function registerWebApi(ctx) {
  if (!ctx || typeof ctx.inject !== 'function') return false;
  let registered = false;
  try {
    ctx.inject(['connection'], (scoped) => {
      const connection =
        (typeof scoped.get === 'function' ? scoped.get('connection') : undefined) ??
        scoped.connection;
      const register =
        connection?.fetch && typeof connection.fetch.register === 'function'
          ? connection.fetch.register.bind(connection.fetch)
          : null;
      if (!register) return;

      const routes = [
        {
          path: '/api/ai-daily-digest/overview',
          fetch: async () => {
            try {
              return jsonResponse({ ok: true, value: buildOverview() });
            } catch (err) {
              return failureResponse('ai-digest/overview-failed', String(err?.message ?? err));
            }
          },
        },
        {
          path: '/api/ai-daily-digest/report',
          fetch: async (request) => {
            let payload;
            try {
              payload = await request.json();
            } catch {
              return failureResponse('ai-digest/invalid-request', 'Expected a JSON request body.', 400);
            }
            const date = typeof payload?.date === 'string' ? payload.date.trim() : '';
            const version = payload?.version === undefined ? 0 : Number(payload.version);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
              return failureResponse(
                'ai-digest/invalid-date',
                'Expected a report date as YYYY-MM-DD.',
                400,
              );
            }
            if (!Number.isInteger(version) || version < 0) {
              return failureResponse(
                'ai-digest/invalid-version',
                'Expected a non-negative report version.',
                400,
              );
            }
            const report = readReportBody(date, version);
            if (report === null) {
              return failureResponse('ai-digest/report-not-found', 'Report not found.', 404);
            }
            return jsonResponse({
              ok: true,
              value: { date, version, report, items: reportFavoriteItems(date, version) },
            });
          },
        },
        {
          path: '/api/ai-daily-digest/favorites/list',
          fetch: favoriteRoute(async (payload) => {
            const items = listFavorites({ query: payload.query, order: payload.order });
            return { items, total: items.length };
          }),
        },
        {
          path: '/api/ai-daily-digest/favorites/add',
          fetch: favoriteRoute(async (payload) => addFavorite({
            date: payload.date,
            version: payload.version === undefined ? 0 : Number(payload.version),
            id: String(payload.id ?? ''),
          })),
        },
        {
          path: '/api/ai-daily-digest/favorites/remove',
          fetch: favoriteRoute(async (payload) => removeFavorite(String(payload.id ?? ''))),
        },
        {
          path: '/api/ai-daily-digest/favorites/note',
          fetch: favoriteRoute(async (payload) => ({
            favorite: updateFavoriteNote(String(payload.id ?? ''), payload.note),
          })),
        },
      ];

      for (const route of routes) {
        try {
          scoped.effect(
            () =>
              register(
                {
                  path: route.path,
                  methods: ['POST'],
                  requestBody: 'buffered',
                  fetch: route.fetch,
                },
                `ai-digest: ${route.path} route`,
              ),
            `ai-digest: web ${route.path}`,
          );
          registered = true;
        } catch {
          /* one unavailable route must not disable the rest of the plugin */
        }
      }
    });
  } catch {
    return false;
  }
  return registered;
}
