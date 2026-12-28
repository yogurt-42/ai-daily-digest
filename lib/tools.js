import {
  appendRawEntry,
  cleanupOldRecords,
  findDuplicate,
  nextReportVersion,
  readRaw,
  recentArchives,
  writeArchive,
  writeReport,
} from './archive.js';
import {
  listInterests,
  collectExpiredInterests,
  loadLongTerm,
  patchLongTerm,
  removeInterest,
  addInterest,
  setWeight,
  renewInterest,
  promoteInterest,
} from './preferences.js';
import {
  ConfigError,
  RELEVANCE_LEVELS,
  applyConfigPatch,
  defaultSettings,
  isConfigured,
  loadProfile,
  saveProfile,
} from './profile.js';
import { buildRunGuide, evaluationVoiceGuidance } from './prompts.js';
import { describePersona } from './persona.js';
import { checkProject, searchRepositories, tokenStatus } from './github.js';
import { describeWebSearch, searchGithub, searchNews } from './search.js';
import {
  ensureActiveRun,
  loadGithubStars,
  loadState,
  loadWatch,
  mergeStars,
  saveGithubStars,
  saveState,
  saveWatch,
} from './state.js';
import {
  addDateDays,
  canonicalUrl,
  charLength,
  clampInt,
  localDateString,
  normalizeRepo,
  normalizeTitle,
  writeJsonFile,
} from './util.js';
import { markAutoHandled } from './runner.js';
import {
  PLUGIN_HOME,
  archiveJsonPath,
  rawJsonPath,
  reportPath,
  runPath,
} from './paths.js';

const SOURCE_KINDS = ['news', 'github'];
const RELEVANCE_TEXT = { any: 'any（不按相关性过滤）', related: 'related（清楚相关）', strong: 'strong（直接相关）' };
const TEXT_OUTPUT = {
  schema: { type: 'object', additionalProperties: true },
  render: (_args, value) => [
    { type: 'text', text: JSON.stringify(value, null, 2) },
  ],
};

function safe(value) {
  if (value === undefined) return null;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return { ok: false, code: 'SERIALIZE_ERROR', message: 'tool result is not valid JSON' };
  }
}

function fail(code, message, extra = {}) {
  return { ok: false, code, message, ...extra };
}

function datesFor(profile) {
  const tz = profile.settings.schedule.timeZone;
  const now = new Date();
  const runDate = localDateString(now, tz);
  return { runDate, reportDate: addDateDays(runDate, -1), now };
}

function targetAllowed(profile, exec) {
  const current = exec?.agent?.session?.id;
  const target = profile.settings.targetSessionId;
  return !current || !target || current === target;
}

function queryList(input) {
  if (!Array.isArray(input)) return { queries: [], error: 'queries must be an array of non-empty strings' };
  const queries = [];
  const seen = new Set();
  for (const value of input) {
    const query = String(value ?? '').trim();
    if (!query) continue;
    if (query.length > 240) return { queries: [], error: 'query is too long (max 240 characters)' };
    const key = query.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    queries.push(query);
  }
  if (!queries.length) return { queries: [], error: 'at least one non-empty query is required' };
  if (queries.length > 6) return { queries: [], error: 'at most 6 queries per search call' };
  return { queries, error: '' };
}

function trackedProjects(longTerm, temporaryActive) {
  const out = new Map();
  for (const item of longTerm?.projects || []) {
    const repo = normalizeRepo(item?.repo ?? item);
    if (repo) out.set(repo.toLowerCase(), repo);
  }
  for (const item of temporaryActive || []) {
    if (item?.kind !== 'project') continue;
    const repo = normalizeRepo(item.value);
    if (repo) out.set(repo.toLowerCase(), repo);
  }
  return [...out.values()];
}

function rawFacts(reportDate, version = 0) {
  const facts = {
    newsUrls: new Set(),
    projectRepos: new Set(),
  };
  for (const entry of readRaw(reportDate, version)) {
    if (!Array.isArray(entry?.candidates)) continue;
    for (const candidate of entry.candidates) {
      if (entry.source === 'news') {
        const key = canonicalUrl(candidate.url);
        if (key) facts.newsUrls.add(key);
      } else if (entry.source === 'github') {
        const repo = normalizeRepo(candidate.repo || candidate.title || candidate.url);
        if (repo) facts.projectRepos.add(repo.toLowerCase());
      }
    }
  }
  return facts;
}

function normalizeRejected(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const entry of input.slice(0, 100)) {
    if (!entry || typeof entry !== 'object') continue;
    const title = String(entry.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 240);
    const url = String(entry.url ?? '').trim().slice(0, 1000);
    const reason = String(entry.reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!title && !url) continue;
    out.push({ title, url, reason });
  }
  return out;
}

export function createToolDefinitions(ctx) {
  const status = {
    name: 'ai_digest_status',
    description:
      '查看 AI 日报的配置、长期/临时倾向、目标会话、GitHub token 状态、最近运行状态和默认值，并说明当前会话的人设来源（Agent preset、persona 插件、工作区说明和 profile 配置）。首次配置（/digest setup）也先调用它。',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: TEXT_OUTPUT,
    execute: async (_args, exec) => {
      const profile = loadProfile();
      const { runDate, reportDate } = datesFor(profile);
      const state = loadState();
      const interests = listInterests(runDate);
      const agent = exec?.agent;
      const persona = await describePersona(ctx, agent, profile).catch(() => null);
      const profileContext =
        ctx?.profileContext ??
        (typeof ctx?.get === 'function' ? ctx.get('profileContext') : undefined);
      const web = (typeof ctx?.get === 'function' ? ctx.get('web') : undefined) ?? ctx?.web;
      const environment = {
        profile: {
          name: persona?.inherit?.profile?.name || profileContext?.name || '',
          dir: persona?.inherit?.profile?.dir || profileContext?.dir || '',
          patchPath: persona?.inherit?.profile?.patchPath || profileContext?.patchPath || '',
        },
        currentSessionId: agent?.session?.id || '',
        targetSessionId: profile.settings.targetSessionId,
        currentCwd: agent?.session?.header?.cwd || '',
        model: agent?.options
          ? {
              provider: agent.options.provider || '',
              model: agent.options.model || '',
              reasoningEffort: agent.options.reasoningEffort || '',
            }
          : null,
        searchAvailable: Boolean(web && typeof web.search === 'function'),
      };
      return safe({
        ok: true,
        configured: isConfigured(profile),
        setupComplete: profile.setupComplete,
        user: profile.user,
        settings: profile.settings,
        defaults: defaultSettings(),
        currentSessionId: agent?.session?.id || '',
        targetSessionId: profile.settings.targetSessionId,
        persona,
        environment,
        dataDir: PLUGIN_HOME,
        githubToken: tokenStatus(),
        interests: {
          longTerm: interests.longTerm,
          temporary: interests.shortTerm,
        },
        runtime: {
          runDate,
          reportDate,
          lastAutoRunDate: state.lastAutoRunDate,
          lastAutoRunError: state.lastAutoRunError,
          lastRunOutcome: state.lastRunOutcome,
          lastAutoFailure: state.lastAutoFailure,
          activeRun: state.activeRun
            ? {
                runDate: state.activeRun.runDate,
                reportDate: state.activeRun.reportDate,
                finished: state.activeRun.finished === true,
                backfills: state.activeRun.backfills,
                maxBackfills: state.activeRun.maxBackfills,
              }
            : null,
          lastFinished: state.lastFinished,
        },
      });
    },
  };

  const selfCheck = {
    name: 'ai_digest_self_check',
    description:
      '检查宿主 web 搜索和 GitHub 项目来源的可用性，并各试查一次。用于 /digest setup 阶段提前暴露搜索或 GitHub 故障；不写 raw，不计补抓。',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: TEXT_OUTPUT,
    execute: async () => {
      const token = tokenStatus();
      const webInfo = describeWebSearch(ctx);
      let news;
      try {
        news = await searchNews(ctx, {
          queries: ['DeepSeek'],
          perQuery: 1,
          signal: AbortSignal.timeout(8000),
        });
      } catch (err) {
        const timeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
        news = {
          candidates: [],
          errors: [
            {
              query: 'DeepSeek',
              message: timeout ? '搜索自检超时（8 秒）' : `搜索自检失败：${String(err?.message || err)}`,
            },
          ],
        };
      }
      const newsErrors = (news.errors || []).map((entry) => entry?.message).filter(Boolean);
      let newsAdvice = '搜索正常。';
      if (!webInfo.available) {
        newsAdvice = '当前宿主没有可用的 web 搜索服务；请检查 DSH 的搜索提供方配置。';
      } else if (newsErrors.length) {
        newsAdvice = '搜索调用失败；检查宿主搜索配置、网络或限额后重试 setup。';
      } else if (!news.candidates.length) {
        newsAdvice = '搜索调用成功，但暂时没有返回结果；可以稍后重试。';
      }

      let github;
      try {
        const result = await searchRepositories('dsh', {
          perPage: 1,
          signal: AbortSignal.timeout(8000),
        });
        github = {
          ok: true,
          query: 'dsh',
          resultCount: result.totalCount,
          rate: result.rate || null,
          error: '',
          advice: token.present
            ? 'GitHub API 可用。'
            : 'GitHub API 可用；当前匿名访问限额较低，长期使用建议配置 token。',
        };
      } catch (err) {
        github = {
          ok: false,
          query: 'dsh',
          resultCount: 0,
          rate: null,
          error: String(err?.message || err),
          advice: 'GitHub 检查失败；检查网络、token 或 API 限额后重试。',
        };
      }

      return safe({
        ok: true,
        checkedAt: new Date().toISOString(),
        search: {
          available: webInfo.available,
          provider: webInfo.provider,
          query: 'DeepSeek',
          ok: !newsErrors.length,
          resultCount: news.candidates.length,
          error: newsErrors.join('；'),
          advice: newsAdvice,
        },
        github,
        githubToken: {
          present: token.present,
          source: token.source,
        },
      });
    },
  };

  const configure = {
    name: 'ai_digest_configure',
    description:
      '保存 AI 日报的结构化配置（首次设置或更新设置）。用户没有明确说的字段不要传，让默认值生效。主题用 {text,weight}，项目为 GitHub owner/repo。首次设置的最后确认必须传 complete=true；它会启用定时器并把当前会话设为目标。未传 complete 的调用只保存草稿，不会启用。',
    parameters: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            about: { type: 'string' },
            language: { type: 'string' },
          },
          additionalProperties: false,
        },
        settings: {
          type: 'object',
          properties: {
            newsMin: { type: 'integer' },
            newsMax: { type: 'integer' },
            maxChars: { type: 'integer' },
            maxBackfills: { type: 'integer' },
            dedupeDays: { type: 'integer' },
            retentionDays: { type: 'integer' },
            relevance: { type: 'string', enum: RELEVANCE_LEVELS },
            defaultTempDays: { type: 'integer' },
            askInterests: { type: 'boolean' },
            includeGithub: { type: 'boolean' },
            evaluationVoice: {
              type: 'object',
              properties: {
                mode: { type: 'string', enum: ['inherit', 'custom'] },
                text: { type: 'string' },
              },
              required: ['mode'],
              additionalProperties: false,
            },
            schedule: {
              type: 'object',
              properties: {
                enabled: { type: 'boolean' },
                time: { type: 'string' },
                timeZone: { type: 'string' },
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
        topics: { type: 'array', description: '长期领域；元素可为字符串或 {text,weight}。' },
        excludes: { type: 'array', items: { type: 'string' } },
        projects: { type: 'array', items: { type: 'string' } },
        complete: {
          type: 'boolean',
          description: '首次设置只有在用户最终确认后才传 true；它启用定时器并把当前会话设为目标。',
        },
      },
      additionalProperties: false,
    },
    output: TEXT_OUTPUT,
    execute: async (args, exec) => {
      try {
        const profile = loadProfile();
        const result = applyConfigPatch(
          profile,
          { user: args?.user ?? {}, settings: args?.settings ?? {} },
          { sessionId: exec?.agent?.session?.id ?? '', complete: args?.complete === true },
        );
        const saved = saveProfile(result.profile);
        const hasLongTermPatch =
          args?.topics !== undefined || args?.excludes !== undefined || args?.projects !== undefined;
        if (hasLongTermPatch) {
          patchLongTerm({ topics: args.topics, excludes: args.excludes, projects: args.projects });
        }
        let skippedToday = false;
        if (!result.wasSetup && saved.setupComplete) skippedToday = markAutoHandled(ctx);
        const interests = listInterests(datesFor(saved).runDate);
        return safe({
          ok: true,
          configured: isConfigured(saved),
          skippedAutoToday: skippedToday,
          user: saved.user,
          settings: saved.settings,
          targetSessionId: saved.settings.targetSessionId,
          longTerm: interests.longTerm,
          temporary: interests.shortTerm,
        });
      } catch (err) {
        if (err instanceof ConfigError) return safe(fail(err.code, err.message));
        throw err;
      }
    },
  };

  const preferences = {
    name: 'ai_digest_preferences',
    description:
      '查看或调整 AI 日报的长期/临时关注倾向。用户说关注某领域/项目、某项多一些、某项别看了、续期、转长期或不用了时使用。长期用 scope=long-term，临时用 scope=short-term；排除用 kind=exclude（长期）。',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'add', 'remove', 'set_weight', 'renew', 'promote', 'forget'],
        },
        scope: { type: 'string', enum: ['long-term', 'short-term'] },
        kind: { type: 'string', enum: ['topic', 'project', 'exclude'] },
        value: { type: 'string' },
        id: { type: 'string' },
        weight: { type: 'integer', minimum: 1, maximum: 3 },
        days: { type: 'integer', minimum: 1, maximum: 365 },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: TEXT_OUTPUT,
    execute: async (args) => {
      const profile = loadProfile();
      const { runDate } = datesFor(profile);
      const action = String(args?.action ?? '');
      const kind = args?.kind || (normalizeRepo(args?.value) ? 'project' : 'topic');
      const scope = args?.scope || (kind === 'exclude' ? 'long-term' : 'short-term');
      let result;
      if (action === 'list') {
        const interests = listInterests(runDate);
        return safe({
          ok: true,
          runDate,
          longTerm: interests.longTerm,
          temporary: interests.shortTerm,
        });
      }
      if (action === 'add') {
        result = addInterest({
          scope,
          kind,
          value: args?.value,
          weight: args?.weight,
          days: args?.days,
          runDate,
          defaultTempDays: profile.settings.defaultTempDays,
        });
      } else if (action === 'remove' || action === 'forget') {
        result = removeInterest({
          scope: action === 'forget' ? 'short-term' : scope,
          kind,
          value: args?.value,
          id: args?.id,
        });
      } else if (action === 'set_weight') {
        result = setWeight({
          scope: args?.scope || 'long-term',
          kind,
          value: args?.value,
          weight: args?.weight ?? 1,
        });
      } else if (action === 'renew') {
        result = renewInterest({
          id: args?.id,
          kind,
          value: args?.value,
          days: args?.days,
          runDate,
          defaultTempDays: profile.settings.defaultTempDays,
        });
      } else if (action === 'promote') {
        result = promoteInterest({ id: args?.id, kind, value: args?.value });
      } else {
        return safe(fail('INVALID_ACTION', 'unknown action'));
      }
      if (result && result.ok === false) return safe(result);
      const interests = listInterests(runDate);
      return safe({
        ok: true,
        result,
        longTerm: interests.longTerm,
        temporary: interests.shortTerm,
      });
    },
  };

  const begin = {
    name: 'ai_digest_begin',
    description:
      '开始或继续一次日报运行：返回用户信息、长期/临时倾向、最近留档、到期倾向、项目追踪检查、今日剩余补抓次数和写作指南。只能在目标会话中调用，生成前必须先调用它。',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: TEXT_OUTPUT,
    execute: async (_args, exec) => {
      const profile = loadProfile();
      if (!isConfigured(profile)) {
        return safe(fail('NOT_CONFIGURED', '日报尚未配置，先运行 /digest setup。'));
      }
      if (!targetAllowed(profile, exec)) {
        return safe(
          fail('WRONG_SESSION', '日报只能在已配置的目标会话中生成。请在目标会话中操作或重新运行 /digest setup。'),
        );
      }
      const { runDate, reportDate } = datesFor(profile);
      const version = nextReportVersion(reportDate);
      let state = loadState();
      const active = ensureActiveRun(state, {
        runDate,
        reportDate,
        maxBackfills: profile.settings.maxBackfills,
        version,
      });
      cleanupOldRecords(reportDate, profile.settings.retentionDays);
      const longTerm = loadLongTerm();
      const temporary = collectExpiredInterests(runDate);
      if (!Array.isArray(active.projectChecks)) {
        const repos = trackedProjects(longTerm, temporary.active);
        const watch = loadWatch();
        const checks = [];
        for (const repo of repos) {
          checks.push(
            await checkProject(repo, watch.projects[repo], {
              signal: exec?.signal,
              runDate,
            }),
          );
        }
        active.projectChecks = checks;
      }
      state.activeRun = active;
      saveState(state);
      const archives = recentArchives(reportDate, profile.settings.dedupeDays, {
        beforeVersion: active.version,
      });
      const token = tokenStatus();
      const guide = buildRunGuide({
        runDate,
        reportDate,
        newsMin: profile.settings.newsMin,
        newsMax: profile.settings.newsMax,
        maxChars: profile.settings.maxChars,
        maxBackfills: active.maxBackfills,
        dedupeDays: profile.settings.dedupeDays,
        relevance: RELEVANCE_TEXT[profile.settings.relevance] || profile.settings.relevance,
        githubStatus: profile.settings.includeGithub
          ? `启用（${token.present ? 'GitHub token 已配置' : '匿名访问，限额较低'}）`
          : '未启用',
        defaultTempDays: profile.settings.defaultTempDays,
        askInterests: profile.settings.askInterests ? '是' : '否',
        evaluationVoiceGuidance: evaluationVoiceGuidance(profile),
      });
      return safe({
        ok: true,
        runDate,
        reportDate,
        user: profile.user,
        settings: profile.settings,
        longTerm,
        temporary: {
          active: temporary.active,
          expired: temporary.expired,
        },
        archives,
        projectChecks: active.projectChecks || [],
        run: {
          id: active.id,
          version: active.version,
          startedAt: active.startedAt,
          backfills: active.backfills,
          maxBackfills: active.maxBackfills,
          remainingBackfills: Math.max(0, active.maxBackfills - active.backfills),
          sourceCalls: active.sourceCalls,
        },
        githubToken: token,
        guide,
      });
    },
  };

  const search = {
    name: 'ai_digest_search',
    description:
      '搜索日报候选并写入当天 raw 留档。source=news 用宿主 web 搜索；source=github 搜 GitHub 项目。每个来源第一次调用免费，之后每次调用消耗一次补抓；工具会拒绝超过上限。返回候选（含可能重复的 duplicateOf）和剩余补抓次数。',
    parameters: {
      type: 'object',
      properties: {
        source: { type: 'string', enum: SOURCE_KINDS },
        queries: { type: 'array', items: { type: 'string' } },
        perQuery: { type: 'integer', minimum: 1, maximum: 8 },
      },
      required: ['source', 'queries'],
      additionalProperties: false,
    },
    output: TEXT_OUTPUT,
    execute: async (args, exec) => {
      const profile = loadProfile();
      if (!isConfigured(profile)) return safe(fail('NOT_CONFIGURED', '日报尚未配置。'));
      if (!targetAllowed(profile, exec)) {
        return safe(fail('WRONG_SESSION', '日报只能在目标会话中生成。'));
      }
      const source = SOURCE_KINDS.includes(args?.source) ? args.source : '';
      if (!source) return safe(fail('INVALID_SOURCE', 'source must be news or github'));
      if (source === 'github' && !profile.settings.includeGithub) {
        return safe(fail('GITHUB_DISABLED', 'GitHub 来源在设置里关闭了。'));
      }
      const parsed = queryList(args?.queries);
      if (parsed.error) return safe(fail('INVALID_QUERY', parsed.error));
      const perQuery = clampInt(args?.perQuery, 5, 1, 8);
      const { runDate, reportDate } = datesFor(profile);
      const version = nextReportVersion(reportDate);
      const state = loadState();
      if (state.activeRun?.runDate === runDate && state.activeRun?.finished === true) {
        return safe(fail('RUN_FINISHED', '今天的这次运行已经提交完成；如需重新生成，请在目标会话再运行一次 /digest run。'));
      }
      const active = ensureActiveRun(state, {
        runDate,
        reportDate,
        maxBackfills: profile.settings.maxBackfills,
        version,
      });
      state.activeRun = active;
      const firstForSource = !active.sourceCalls?.[source];
      const nextBackfills = (active.backfills || 0) + (firstForSource ? 0 : 1);
      if (nextBackfills > (active.maxBackfills ?? 0)) {
        return safe(
          fail(
            'BACKFILL_LIMIT',
            `补抓次数已用完（最多 ${active.maxBackfills} 次）。请根据已有候选完成日报，或说明内容不足。`,
            { backfills: active.backfills, maxBackfills: active.maxBackfills },
          ),
        );
      }
      active.sourceCalls = active.sourceCalls || { news: 0, github: 0 };
      active.sourceCalls[source] = (active.sourceCalls[source] || 0) + 1;
      active.backfills = nextBackfills;
      saveState(state);

      const archives = recentArchives(reportDate, profile.settings.dedupeDays, {
        beforeVersion: active.version,
      });
      let result;
      if (source === 'news') {
        result = await searchNews(ctx, {
          queries: parsed.queries,
          perQuery,
          signal: exec?.signal,
          archives,
        });
      } else {
        const stars = loadGithubStars();
        result = await searchGithub({
          queries: parsed.queries,
          perQuery,
          signal: exec?.signal,
          archives,
          stars: stars.stars,
          runDate,
        });
        for (const candidate of result.candidates) {
          if (candidate?.repo && candidate.stars !== null && candidate.stars !== undefined) {
            active.pendingStars = active.pendingStars || {};
            active.pendingStars[candidate.repo] = { stars: candidate.stars, date: runDate };
          }
        }
      }
      active.sourceStatus = active.sourceStatus || {};
      const sourceErrors = Array.isArray(result.errors) ? result.errors : [];
      const sourceCandidates = Array.isArray(result.candidates) ? result.candidates : [];
      active.sourceStatus[source] = {
        status: sourceErrors.length
          ? (sourceCandidates.length ? 'partial' : 'error')
          : (sourceCandidates.length ? 'ok' : 'empty'),
        candidates: sourceCandidates.length,
        errors: sourceErrors.length,
        message: sourceErrors.length ? String(sourceErrors[0]?.message || '') : '',
        at: new Date().toISOString(),
      };
      const round = readRaw(reportDate, active.version).length + 1;
      appendRawEntry({
        date: reportDate,
        version: active.version,
        entry: {
          round,
          source,
          queries: parsed.queries,
          at: new Date().toISOString(),
          candidates: result.candidates,
          errors: result.errors,
          rate: result.rate,
        },
      });
      state.activeRun = active;
      saveState(state);
      return safe({
        ok: true,
        source,
        runDate,
        reportDate,
        round,
        queries: parsed.queries,
        candidates: result.candidates,
        errors: result.errors,
        rate: result.rate,
        backfills: active.backfills,
        maxBackfills: active.maxBackfills,
        remainingBackfills: Math.max(0, active.maxBackfills - active.backfills),
      });
    },
  };

  const finish = {
    name: 'ai_digest_finish',
    description:
      '提交并保存一次日报：写入报告、新闻摘要留档、项目名、更新去重数据、项目基线和 GitHub 星数快照。必须先调用 ai_digest_begin。news 摘要必须 ≤20 字符；report 不得超过 maxChars。成功后再把 report 原样作为最终回复。',
    parameters: {
      type: 'object',
      properties: {
        report: { type: 'string' },
        news: { type: 'array' },
        projects: { type: 'array', items: { type: 'string' } },
        rejected: { type: 'array' },
      },
      required: ['report', 'news'],
      additionalProperties: false,
    },
    output: TEXT_OUTPUT,
    execute: async (args, exec) => {
      if (exec?.signal?.aborted) return safe(fail('ABORTED', '日报提交被取消。'));
      const profile = loadProfile();
      if (!isConfigured(profile)) return safe(fail('NOT_CONFIGURED', '日报尚未配置。'));
      if (!targetAllowed(profile, exec)) {
        return safe(fail('WRONG_SESSION', '日报只能在目标会话中提交。'));
      }
      const { runDate, reportDate } = datesFor(profile);
      const state = loadState();
      const active = state.activeRun;
      if (!active || active.runDate !== runDate || active.reportDate !== reportDate) {
        return safe(fail('NO_ACTIVE_RUN', '没有进行中的日报运行，先调用 ai_digest_begin。'));
      }
      if (active.finished === true) {
        return safe(fail('ALREADY_FINISHED', '这次日报已经提交过了。'));
      }
      const version = Number.isInteger(active.version) && active.version >= 0 ? active.version : 0;
      active.version = version;
      const report = String(args?.report ?? '').trim();
      if (!report) return safe(fail('EMPTY_REPORT', 'report 不能为空。'));
      const maxChars = profile.settings.maxChars;
      if (charLength(report) > maxChars) {
        return safe(
          fail(
            'REPORT_TOO_LONG',
            `report 有 ${charLength(report)} 个字符，超过上限 ${maxChars}；请精简后重试。`,
            { chars: charLength(report), maxChars },
          ),
        );
      }
      const rawNews = Array.isArray(args?.news) ? args.news : [];
      if (!Array.isArray(args?.news)) return safe(fail('INVALID_NEWS', 'news 必须是数组。'));
      if (rawNews.length > profile.settings.newsMax) {
        return safe(
          fail('TOO_MANY_NEWS', `news 有 ${rawNews.length} 条，超过设置上限 ${profile.settings.newsMax}。`),
        );
      }
      const news = [];
      const errors = [];
      const seenNews = new Set();
      for (let i = 0; i < rawNews.length; i += 1) {
        const entry = rawNews[i] && typeof rawNews[i] === 'object' ? rawNews[i] : {};
        const title = String(entry.title ?? '').replace(/\s+/g, ' ').trim();
        const url = String(entry.url ?? '').trim();
        const source = String(entry.source ?? '').replace(/\s+/g, ' ').trim();
        const summary = String(entry.summary ?? '').replace(/\s+/g, ' ').trim();
        if (!title || !url) {
          errors.push(`news[${i}] needs title and url`);
          continue;
        }
        if (!summary) {
          errors.push(`news[${i}].summary is required`);
          continue;
        }
        if (charLength(summary) > 20) {
          errors.push(`news[${i}].summary is ${charLength(summary)} chars (max 20)`);
          continue;
        }
        const key = canonicalUrl(url) || normalizeTitle(title);
        if (seenNews.has(key)) {
          errors.push(`news[${i}] duplicates another news item in this run`);
          continue;
        }
        const duplicate = findDuplicate(
          { kind: 'news', title, url },
          recentArchives(reportDate, profile.settings.dedupeDays, { beforeVersion: version }),
        );
        if (duplicate && (duplicate.reason === 'url' || duplicate.reason === 'title')) {
          errors.push(
            `news[${i}] was already archived on ${duplicate.date} (${duplicate.reason})`,
          );
          continue;
        }
        seenNews.add(key);
        news.push({ title, url, source: source || undefined, summary });
      }
      if (errors.length) {
        return safe(
          fail('INVALID_NEWS', `news 校验失败：${errors.join('；')}`, { errors }),
        );
      }

      const raw = rawFacts(reportDate, version);
      const missing = news.filter((item) => !raw.newsUrls.has(canonicalUrl(item.url)));
      if (missing.length) {
        return safe(
          fail(
            'NOT_FROM_SEARCH',
            `以下新闻不在本轮 ai_digest_search 的搜索结果里：${missing.map((item) => item.url).join('、')}。请使用搜索工具返回的 URL。`,
            { missing: missing.map((item) => item.url) },
          ),
        );
      }

      const projects = [];
      const seenProjects = new Set();
      for (const value of Array.isArray(args?.projects) ? args.projects : []) {
        const repo = normalizeRepo(typeof value === 'string' ? value : value?.repo);
        if (!repo) {
          errors.push(`invalid project: ${String(value)}`);
          continue;
        }
        const key = repo.toLowerCase();
        if (seenProjects.has(key)) continue;
        seenProjects.add(key);
        projects.push(repo);
      }
      if (errors.length) return safe(fail('INVALID_PROJECT', errors.join('；'), { errors }));

      const tracked = new Set(
        (active.projectChecks || [])
          .map((check) => normalizeRepo(check?.repo || check?.title || '').toLowerCase())
          .filter(Boolean),
      );
      const unknownProjects = projects.filter((repo) => {
        const key = repo.toLowerCase();
        return !raw.projectRepos.has(key) && !tracked.has(key);
      });
      if (unknownProjects.length) {
        return safe(
          fail(
            'PROJECT_NOT_FROM_SEARCH',
            `以下项目不在本轮 GitHub 搜索或项目追踪结果里：${unknownProjects.join('、')}。`,
            { missing: unknownProjects },
          ),
        );
      }

      const warnings = [];
      if (news.length < profile.settings.newsMin) {
        warnings.push(`入选新闻少于设置的下限（${news.length}/${profile.settings.newsMin}）；确认内容确实不足时可以这样提交。`);
      }

      const newsSource = active.sourceStatus?.news;
      if (news.length === 0 && newsSource?.status === 'error') {
        const message = newsSource.message || '新闻搜索失败';
        state.lastRunOutcome = 'failed';
        state.lastAutoRunError = message;
        state.lastAutoFailure = {
          code: 'NEWS_SOURCE_FAILED',
          class: 'source',
          retryable: true,
          message,
          at: new Date().toISOString(),
          runDate,
        };
        if (state.lastAutoTriggerDate === runDate) {
          state.lastAutoTriggerDate = null;
          state.lastAutoTriggerAt = null;
        }
        saveState(state);
        return safe(fail('NEWS_SOURCE_FAILED', `新闻来源失败，无法提交日报：${message}`));
      }

      const projectFailures = (active.projectChecks || []).filter((check) => check?.status === 'error');
      const partialReasons = [];
      if (projectFailures.length) partialReasons.push(`${projectFailures.length} 个关注项目追踪失败`);
      if (newsSource && ['partial', 'error'].includes(newsSource.status)) {
        partialReasons.push('新闻搜索有部分失败');
      }
      const githubSource = active.sourceStatus?.github;
      if (githubSource && ['partial', 'error'].includes(githubSource.status)) {
        partialReasons.push(githubSource.status === 'partial' ? 'GitHub 搜索有部分失败' : 'GitHub 搜索失败');
      }
      const outcome = partialReasons.length ? 'partial' : 'success';
      if (outcome === 'partial') warnings.push(...partialReasons);

      writeReport(reportDate, report, version);
      writeArchive({ date: reportDate, version, news, projects });
      if (active.pendingStars && Object.keys(active.pendingStars).length) {
        saveGithubStars(mergeStars(loadGithubStars(), active.pendingStars, runDate));
      }
      if (Array.isArray(active.projectChecks) && active.projectChecks.length) {
        const watch = loadWatch();
        for (const check of active.projectChecks) {
          if (check?.repo && check.newBaseline && check.status !== 'error') {
            watch.projects[check.repo] = check.newBaseline;
          }
        }
        saveWatch(watch);
      }
      const rejected = normalizeRejected(args?.rejected);
      const finishedAt = new Date().toISOString();
      active.finished = true;
      active.finishedAt = finishedAt;
      active.outcome = outcome;
      active.warnings = warnings;
      active.reportChars = charLength(report);
      active.newsCount = news.length;
      active.projectCount = projects.length;
      active.rejected = rejected;
      state.activeRun = active;
      state.lastFinished = {
        runDate,
        reportDate,
        version,
        finishedAt,
        outcome,
        warnings,
        newsCount: news.length,
        projectCount: projects.length,
        reportChars: charLength(report),
        sources: active.sourceStatus || null,
      };
      state.lastRunOutcome = outcome;
      state.lastAutoRunDate = runDate;
      state.lastAutoRunAt = finishedAt;
      state.lastAutoRunError = null;
      state.lastAutoFailure = null;
      state.autoAttempts = 0;
      saveState(state);
      writeJsonFile(runPath(reportDate, version), {
        version: 1,
        reportVersion: version,
        runDate,
        reportDate,
        startedAt: active.startedAt,
        finishedAt,
        backfills: active.backfills,
        maxBackfills: active.maxBackfills,
        sourceCalls: active.sourceCalls,
        newsCount: news.length,
        projectCount: projects.length,
        reportChars: charLength(report),
        rejected,
        projectChecks: active.projectChecks || [],
        reportFile: reportPath(reportDate, version),
        archiveFile: archiveJsonPath(reportDate, version),
        rawFile: rawJsonPath(reportDate, version),
      });
      return safe({
        ok: true,
        reportDate,
        version,
        reportChars: charLength(report),
        newsCount: news.length,
        projectCount: projects.length,
        warnings,
        files: {
          report: reportPath(reportDate, version),
          archive: archiveJsonPath(reportDate, version),
          raw: rawJsonPath(reportDate, version),
        },
      });
    },
  };

  return [status, selfCheck, configure, preferences, begin, search, finish];
}

export function registerTools(ctx) {
  const tools = (typeof ctx.get === 'function' ? ctx.get('tools') : undefined) ?? ctx.tools;
  if (!tools || typeof tools.register !== 'function') return [];
  const disposers = [];
  for (const definition of createToolDefinitions(ctx)) {
    try {
      const dispose = tools.register(definition);
      if (typeof dispose === 'function') disposers.push(dispose);
    } catch (err) {
      console.error(`[ai-digest] register tool ${definition.name} failed: ${err?.message ?? err}`);
    }
  }
  return disposers;
}

export const __test__ = {
  datesFor,
  trackedProjects,
  rawFacts,
  normalizeRejected,
  queryList,
  TEXT_OUTPUT,
};
