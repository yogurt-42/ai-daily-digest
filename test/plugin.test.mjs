import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  addDateDays,
  canonicalUrl,
  charLength,
  localDateString,
  localTimeString,
  normalizeRepo,
  normalizeScheduleTime,
  normalizeTitle,
  titleSimilarity,
} from '../lib/util.js';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';
process.env.GITHUB_TOKEN = '';
process.env.GH_TOKEN = '';

const profileModule = await import('../lib/profile.js');
const preferencesModule = await import('../lib/preferences.js');
const archiveModule = await import('../lib/archive.js');
const stateModule = await import('../lib/state.js');
const toolsModule = await import('../lib/tools.js');
const searchModule = await import('../lib/search.js');
const pathsModule = await import('../lib/paths.js');
const commandsModule = await import('../lib/commands.js');
const personaModule = await import('../lib/persona.js');
const promptsModule = await import('../lib/prompts.js');
const webApiModule = await import('../lib/web-api.js');

const { applyConfigPatch, ConfigError, defaultProfile, isConfigured, loadProfile, saveProfile } = profileModule;
const { addInterest, collectExpiredInterests, listInterests, loadLongTerm, promoteInterest } = preferencesModule;
const { findDuplicate, readArchive, recentArchives, writeArchive } = archiveModule;
const { loadState, saveState } = stateModule;
const { createToolDefinitions } = toolsModule;
const { searchNews } = searchModule;
const { describePersona } = personaModule;

beforeEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
});

test('zoning and date helpers use the requested timezone', () => {
  const date = new Date('2026-12-22T16:30:15Z');
  assert.equal(localDateString(date, 'Asia/Shanghai'), '2026-12-23');
  assert.equal(localTimeString(date, 'Asia/Shanghai'), '00:30:15');
  assert.equal(addDateDays('2026-12-31', 1), '2027-01-01');
  assert.equal(normalizeScheduleTime('8:05'), '08:05:00');
  assert.equal(normalizeScheduleTime('08:30:15'), '08:30:15');
  assert.equal(normalizeScheduleTime('24:00'), null);
});

test('url, repo, and headline helpers are conservative but useful', () => {
  assert.equal(
    canonicalUrl('https://www.example.com/a/b/?utm_source=x&utm_medium=y#part'),
    'https://example.com/a/b',
  );
  assert.equal(normalizeRepo('https://github.com/Foo/Bar.git'), 'Foo/Bar');
  assert.equal(normalizeRepo('foo/bar'), 'foo/bar');
  assert.equal(normalizeRepo('not a repo'), '');
  assert.equal(normalizeTitle('Hello, World!'), 'helloworld');
  assert.ok(titleSimilarity('DeepSeek 发布新模型', 'DeepSeek发布新模型') > 0.9);
  assert.ok(titleSimilarity('DeepSeek 发布新模型', '完全不同的标题') < 0.2);
});

test('config patch is structured, validates bounds, and sets the target session', () => {
  const base = defaultProfile();
  assert.equal(isConfigured(base), false);
  const { profile, wasSetup } = applyConfigPatch(
    base,
    {
      user: { about: 'agent operator' },
      settings: {
        newsMin: 2,
        newsMax: 4,
        maxChars: 900,
        maxBackfills: 1,
        dedupeDays: 2,
        retentionDays: 8,
        relevance: 'strong',
        includeGithub: false,
        schedule: { time: '09:15', timeZone: 'Asia/Shanghai' },
      },
      topics: [{ text: 'AI', weight: 2 }],
      excludes: ['crypto'],
      projects: ['owner/repo'],
    },
    { sessionId: 'session-test' },
  );
  assert.equal(wasSetup, false);
  assert.equal(profile.setupComplete, true);
  assert.equal(profile.settings.targetSessionId, 'session-test');
  assert.equal(profile.settings.schedule.time, '09:15:00');
  assert.equal(profile.settings.relevance, 'strong');
  assert.throws(
    () => applyConfigPatch(base, { settings: { newsMin: 7, newsMax: 5 } }, { sessionId: 's' }),
    ConfigError,
  );
  assert.throws(
    () => applyConfigPatch(base, { settings: { dedupeDays: 9, retentionDays: 3 } }, { sessionId: 's' }),
    ConfigError,
  );
  assert.throws(() => applyConfigPatch(base, { settings: {} }, {}), /target conversation/i);

  const saved = saveProfile(profile);
  const loaded = loadProfile();
  assert.equal(loaded.settings.targetSessionId, saved.settings.targetSessionId);
  assert.equal(loaded.settings.maxChars, 900);
});

test('setup stays disabled until the final complete flag, which binds the session as target', async () => {
  const ctx = { get() { return undefined; } };
  const definitions = Object.fromEntries(createToolDefinitions(ctx).map((tool) => [tool.name, tool]));
  const exec = { agent: { session: { id: 'session-setup' } } };
  const settings = {
    includeGithub: false,
    schedule: { time: '23:59:00', timeZone: 'UTC' },
  };

  const draft = await definitions.ai_digest_configure.execute({ settings, complete: false }, exec);
  assert.equal(draft.ok, true);
  assert.equal(draft.configured, false);
  assert.equal(loadProfile().setupComplete, false);
  assert.equal(loadProfile().settings.targetSessionId, '');

  const done = await definitions.ai_digest_configure.execute(
    {
      settings: { ...settings, evaluationVoice: { mode: 'custom', text: '评价直接说判断。' } },
      complete: true,
    },
    exec,
  );
  assert.equal(done.ok, true);
  assert.equal(done.configured, true);
  assert.equal(loadProfile().setupComplete, true);
  assert.equal(loadProfile().settings.targetSessionId, 'session-setup');
  assert.equal(loadProfile().settings.evaluationVoice.mode, 'custom');
  assert.equal(loadProfile().settings.evaluationVoice.text, '评价直接说判断。');
});

test('persona sources point to the preset, persona plugin, workspace instructions, and profile', async () => {
  const cwd = path.join(home, 'workspace');
  fs.mkdirSync(cwd, { recursive: true });
  fs.writeFileSync(path.join(cwd, 'AGENTS.md'), '# identity\n', 'utf8');
  const registry = {
    defaultId: 'standard',
    composedPreset: () => 'standard',
    remoteExportList: async () => ({
      presets: [{ id: 'standard', name: 'Standard', description: 'default', isDefault: true }],
    }),
    list: async () => [{ id: 'standard', name: 'Standard' }],
    compositionInventory: async () => [
      {
        id: 'standard',
        isDefault: true,
        rows: [
          { moduleName: '@deepseek-ai/dsh-persona' },
          { moduleName: '@deepseek-ai/dsh-agent-instructions' },
        ],
      },
    ],
  };
  const profileDir = path.join(home, 'profiles', 'test');
  const patchPath = path.join(profileDir, 'cordis.patch.yml');
  const ctx = {
    profileContext: { name: 'test', dir: profileDir, patchPath },
    get(name) {
      if (name === 'agentPresets') return registry;
      if (name === 'profileContext') return this.profileContext;
      return undefined;
    },
  };
  const agent = {
    ctx: {},
    session: { id: 'session-test', header: { cwd, agentPreset: 'standard' } },
  };
  const configured = applyConfigPatch(
    defaultProfile(),
    { settings: { includeGithub: false, schedule: { time: '23:59:00', timeZone: 'UTC' } } },
    { sessionId: 'session-test' },
  ).profile;
  const source = await describePersona(ctx, agent, configured);

  assert.equal(source.inherit.presetId, 'standard');
  assert.equal(source.inherit.isDefault, true);
  assert.ok(source.inherit.workspaceInstructions.includes(path.join(cwd, 'AGENTS.md')));
  assert.ok(source.inherit.sources.some((item) => item.kind === 'plugin' && item.value === '@deepseek-ai/dsh-persona'));
  assert.ok(source.inherit.sources.some((item) => item.kind === 'instructions' && item.path === path.join(cwd, 'AGENTS.md')));
  assert.ok(source.inherit.sources.some((item) => item.kind === 'profile' && item.path === patchPath));
  assert.ok(source.inherit.summary.includes('@deepseek-ai/dsh-persona'));
  assert.ok(source.inherit.summary.includes(path.join(cwd, 'AGENTS.md')));
  assert.equal(source.matchesTarget, true);
});

test('the onboarding prompt carries the session id, persona summary, and final-complete rule', () => {
  const prompt = promptsModule.buildOnboardingPrompt({
    sessionId: 'session-prompts',
    personaSummary: '目标会话 preset：standard\n人设插件：@deepseek-ai/dsh-persona',
  });
  assert.match(prompt, /session-prompts/);
  assert.match(prompt, /@deepseek-ai\/dsh-persona/);
  assert.match(prompt, /complete: true/);
  assert.match(prompt, /当前人设/);
});

test('the default evaluation guidance uses the target agent persona and custom text is substituted', () => {
  const inherited = promptsModule.evaluationVoiceGuidance(defaultProfile());
  assert.match(inherited, /当前会话的 Agent 人设/);
  const profile = defaultProfile();
  profile.settings.evaluationVoice = { mode: 'custom', text: '别播报，直接说判断。' };
  assert.match(promptsModule.evaluationVoiceGuidance(profile), /别播报，直接说判断。/);
});

test('temporary interests use natural days and expire with grace', () => {
  const added = addInterest({
    scope: 'short-term',
    kind: 'topic',
    value: 'coding agents',
    days: 3,
    runDate: '2026-12-23',
    defaultTempDays: 3,
  });
  assert.equal(added.ok, true);
  assert.equal(added.item.expiresOn, '2026-12-26');
  assert.equal(listInterests('2026-12-24').shortTerm.active.length, 1);
  assert.equal(listInterests('2026-12-27').shortTerm.expired.length, 1);

  const expired = collectExpiredInterests('2026-12-27');
  assert.equal(expired.expired.length, 1);
  assert.equal(expired.expired[0].askedOn, '2026-12-27');
  assert.equal(collectExpiredInterests('2026-12-30').forgotten.length, 0);
  assert.equal(collectExpiredInterests('2026-12-31').forgotten.length, 1);
});

test('temporary projects can be promoted and long-term excludes are supported', () => {
  addInterest({ scope: 'short-term', kind: 'project', value: 'owner/repo', runDate: '2026-12-23' });
  addInterest({ scope: 'long-term', kind: 'exclude', value: 'crypto', runDate: '2026-12-23' });
  const promoted = promoteInterest({ kind: 'project', value: 'owner/repo' });
  assert.equal(promoted.ok, true);
  assert.equal(promoted.promoted.kind, 'project');
  const longTerm = loadLongTerm();
  assert.ok(longTerm.projects.some((item) => item.repo === 'owner/repo'));
  assert.ok(longTerm.excludes.includes('crypto'));
  assert.equal(listInterests('2026-12-23').shortTerm.all.length, 0);
});

test('archives keep dedupe metadata and find duplicates by url or title', () => {
  writeArchive({
    date: '2026-12-22',
    news: [{ title: 'A headline', url: 'https://example.com/a', source: 'example.com', summary: '一句话摘要' }],
    projects: ['owner/repo'],
  });
  const archive = readArchive('2026-12-22');
  assert.equal(archive.news.length, 1);
  assert.equal(archive.projects[0], 'owner/repo');
  assert.ok(findDuplicate({ kind: 'news', title: 'A headline', url: 'https://example.com/a' }, [archive]));
  assert.ok(findDuplicate({ kind: 'news', title: 'A headline', url: 'https://other.example/b' }, [archive]));
  assert.ok(findDuplicate({ kind: 'project', repo: 'owner/repo' }, [archive]));
  assert.equal(findDuplicate({ kind: 'news', title: 'Different', url: 'https://other.example/c' }, [archive]), null);
});

test('web search dedupes within a batch and marks archived duplicates', async () => {
  writeArchive({
    date: '2026-12-22',
    news: [{ title: 'Old story', url: 'https://example.com/old', source: 'example.com', summary: '旧闻' }],
    projects: [],
  });
  const ctx = {
    get(name) {
      if (name !== 'web') return undefined;
      return {
        async search({ query }) {
          if (query === 'fail') throw new Error('search down');
          return {
            sources: [
              { url: 'https://example.com/old', title: 'Old story', snippet: 'old' },
              { url: 'https://example.com/new?a=1&utm_source=x', title: 'New story', snippet: 'new' },
            ],
          };
        },
      };
    },
  };
  const result = await searchNews(ctx, {
    queries: ['ok', 'ok2', 'fail'],
    perQuery: 5,
    archives: recentArchives('2026-12-23', 1),
  });
  assert.equal(result.candidates.length, 2);
  const old = result.candidates.find((item) => item.url.includes('/old'));
  assert.ok(old.duplicateOf);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].query, 'fail');
});

test('the tool flow configures, begins, searches, and finishes a digest', async () => {
  const web = {
    async search() {
      return {
        sources: [
          {
            url: 'https://example.com/test-news',
            title: 'Test news',
            snippet: 'A short test snippet',
            publishedAt: '2026-12-22',
          },
        ],
      };
    },
  };
  const ctx = {
    get(name) {
      if (name === 'web') return web;
      return undefined;
    },
  };
  const definitions = Object.fromEntries(createToolDefinitions(ctx).map((tool) => [tool.name, tool]));
  const exec = { agent: { session: { id: 'session-test' } } };

  const statusBefore = await definitions.ai_digest_status.execute({}, exec);
  assert.equal(statusBefore.ok, true);
  assert.equal(statusBefore.configured, false);
  assert.equal(statusBefore.currentSessionId, 'session-test');
  assert.equal(statusBefore.persona.currentSessionId, 'session-test');
  assert.equal(statusBefore.environment.currentSessionId, 'session-test');

  const configured = await definitions.ai_digest_configure.execute(
    {
      user: { about: 'agent operator' },
      settings: {
        newsMin: 1,
        newsMax: 3,
        maxChars: 1100,
        maxBackfills: 1,
        includeGithub: false,
        schedule: { time: '23:59:00', timeZone: 'UTC' },
        evaluationVoice: { mode: 'custom', text: '少点播报腔，直接说判断。' },
      },
      topics: [{ text: 'AI', weight: 2 }],
      complete: true,
    },
    exec,
  );
  assert.equal(configured.ok, true);
  assert.equal(configured.configured, true);
  assert.equal(configured.targetSessionId, 'session-test');
  assert.equal(configured.settings.evaluationVoice.mode, 'custom');

  const began = await definitions.ai_digest_begin.execute({}, exec);
  assert.equal(began.ok, true);
  assert.ok(began.guide.includes(began.reportDate));
  assert.ok(!began.guide.includes('{{'));
  assert.ok(began.guide.includes('少点播报腔，直接说判断。'));
  assert.ok(began.guide.includes('评价：'));
  assert.ok(began.guide.includes('紧跟在该条事实下面'));

  const wrongSession = await definitions.ai_digest_begin.execute({}, {
    agent: { session: { id: 'session-other' } },
  });
  assert.equal(wrongSession.ok, false);
  assert.equal(wrongSession.code, 'WRONG_SESSION');

  const searched = await definitions.ai_digest_search.execute(
    { source: 'news', queries: ['test query'], perQuery: 5 },
    exec,
  );
  assert.equal(searched.ok, true);
  assert.equal(searched.candidates.length, 1);
  const candidate = searched.candidates[0];

  const report = [
    `# ${searched.reportDate || began.reportDate} AI 日报`,
    '',
    '## 正文',
    `1. ${candidate.title} — 一条测试事实（example.com，2026-12-22）`,
    '',
    '## AI 评价',
    '1. 这是逐条 AI 评价。',
  ].join('\n');

  const dirtyState = loadState();
  dirtyState.lastAutoFailure = {
    code: 'OLD_FAILURE',
    class: 'source',
    retryable: true,
    message: 'old failure',
  };
  saveState(dirtyState);

  const finished = await definitions.ai_digest_finish.execute(
    {
      report,
      news: [
        {
          title: candidate.title,
          url: candidate.url,
          source: candidate.source,
          summary: '测试摘要',
        },
      ],
      projects: [],
    },
    exec,
  );
  assert.equal(finished.ok, true, JSON.stringify(finished));
  const archive = readArchive(began.reportDate);
  assert.equal(archive.news.length, 1);
  assert.equal(archive.news[0].summary, '测试摘要');
  const state = loadState();
  assert.equal(state.activeRun.finished, true);
  assert.equal(state.lastFinished.reportChars, charLength(report));
  assert.equal(state.lastAutoRunDate, state.lastFinished.runDate);
  assert.equal(state.lastAutoRunAt, state.lastFinished.finishedAt);
  assert.equal(state.lastAutoRunError, null);
  assert.equal(state.lastAutoFailure, null);
  assert.equal(state.lastRunOutcome, 'success');
  assert.equal(state.lastFinished.outcome, 'success');
  assert.ok(fs.existsSync(pathsModule.archiveJsonPath(began.reportDate)));
});

test('finish marks a report partial when a tracked project failed', async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: 'https://example.com/partial-news', title: 'Partial news', snippet: 'snippet' },
        ],
      };
    },
  };
  const ctx = { get(name) { return name === 'web' ? web : undefined; } };
  const definitions = Object.fromEntries(createToolDefinitions(ctx).map((tool) => [tool.name, tool]));
  const exec = { agent: { session: { id: 'session-test' } } };
  await definitions.ai_digest_configure.execute(
    {
      settings: { includeGithub: false, newsMin: 1, newsMax: 2, schedule: { time: '23:59:00', timeZone: 'UTC' } },
      complete: true,
    },
    exec,
  );
  await definitions.ai_digest_begin.execute({}, exec);
  const searched = await definitions.ai_digest_search.execute(
    { source: 'news', queries: ['partial'], perQuery: 2 },
    exec,
  );
  const candidate = searched.candidates[0];
  const state = loadState();
  state.activeRun.projectChecks = [{ repo: 'owner/broken', status: 'error', message: 'boom' }];
  saveState(state);

  const finished = await definitions.ai_digest_finish.execute(
    {
      report: '# partial digest',
      news: [{ title: candidate.title, url: candidate.url, source: candidate.source, summary: '部分成功' }],
      projects: [],
    },
    exec,
  );
  assert.equal(finished.ok, true, JSON.stringify(finished));
  const after = loadState();
  assert.equal(after.lastFinished.outcome, 'partial');
  assert.equal(after.lastRunOutcome, 'partial');
  assert.ok(after.lastFinished.warnings.some((item) => item.includes('关注项目')));
  assert.equal(after.lastFinished.sources.news.status, 'ok');
});

test('finish marks a report partial when GitHub search failed', async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: 'https://example.com/github-partial-news', title: 'GitHub partial news', snippet: 'snippet' },
        ],
      };
    },
  };
  const ctx = { get(name) { return name === 'web' ? web : undefined; } };
  const definitions = Object.fromEntries(createToolDefinitions(ctx).map((tool) => [tool.name, tool]));
  const exec = { agent: { session: { id: 'session-test' } } };
  await definitions.ai_digest_configure.execute(
    {
      settings: { includeGithub: true, newsMin: 1, newsMax: 2, schedule: { time: '23:59:00', timeZone: 'UTC' } },
      complete: true,
    },
    exec,
  );
  await definitions.ai_digest_begin.execute({}, exec);
  const searched = await definitions.ai_digest_search.execute(
    { source: 'news', queries: ['github partial'], perQuery: 2 },
    exec,
  );
  const candidate = searched.candidates[0];
  const state = loadState();
  state.activeRun.sourceStatus.github = {
    status: 'error',
    candidates: 0,
    errors: 1,
    message: 'rate limited',
  };
  saveState(state);

  const finished = await definitions.ai_digest_finish.execute(
    {
      report: '# partial github digest',
      news: [{ title: candidate.title, url: candidate.url, source: candidate.source, summary: 'GitHub 部分' }],
      projects: [],
    },
    exec,
  );
  assert.equal(finished.ok, true, JSON.stringify(finished));
  const after = loadState();
  assert.equal(after.lastFinished.outcome, 'partial');
  assert.ok(after.lastFinished.warnings.some((item) => item.includes('GitHub')));
  assert.equal(after.lastFinished.sources.github.status, 'error');
});

test('finish refuses the report when the news source failed', async () => {
  const web = { async search() { throw new Error('search down'); } };
  const ctx = { get(name) { return name === 'web' ? web : undefined; } };
  const definitions = Object.fromEntries(createToolDefinitions(ctx).map((tool) => [tool.name, tool]));
  const exec = { agent: { session: { id: 'session-test' } } };
  await definitions.ai_digest_configure.execute(
    {
      settings: { includeGithub: false, newsMin: 1, newsMax: 2, schedule: { time: '23:59:00', timeZone: 'UTC' } },
      complete: true,
    },
    exec,
  );
  await definitions.ai_digest_begin.execute({}, exec);
  const searched = await definitions.ai_digest_search.execute(
    { source: 'news', queries: ['fail'], perQuery: 2 },
    exec,
  );
  assert.equal(searched.ok, true);
  assert.equal(searched.errors.length, 1);

  const finished = await definitions.ai_digest_finish.execute(
    { report: '# failed digest', news: [], projects: [] },
    exec,
  );
  assert.equal(finished.ok, false);
  assert.equal(finished.code, 'NEWS_SOURCE_FAILED');
  const state = loadState();
  assert.equal(state.lastRunOutcome, 'failed');
  assert.equal(state.lastAutoFailure.code, 'NEWS_SOURCE_FAILED');
  assert.equal(state.lastAutoFailure.class, 'source');
  assert.equal(state.lastAutoRunDate, null);
});

test('finish rejects summaries longer than 20 characters', async () => {
  const ctx = { get() { return undefined; } };
  const definitions = Object.fromEntries(createToolDefinitions(ctx).map((tool) => [tool.name, tool]));
  const exec = { agent: { session: { id: 'session-test' } } };
  await definitions.ai_digest_configure.execute(
    {
      settings: { includeGithub: false, newsMin: 1, newsMax: 2, schedule: { time: '23:59:00', timeZone: 'UTC' } },
      complete: true,
    },
    exec,
  );
  const began = await definitions.ai_digest_begin.execute({}, exec);
  const result = await definitions.ai_digest_finish.execute(
    {
      report: '# title',
      news: [
        {
          title: 'T',
          url: 'https://example.com/x',
          source: 'example.com',
          summary: '这是一个明显超过二十个字符上限的测试摘要呀',
        },
      ],
      projects: [],
    },
    exec,
  );
  assert.equal(result.ok, false);
  assert.equal(result.code, 'INVALID_NEWS');
  assert.ok(result.errors.some((item) => item.includes('max 20')));
  assert.equal(loadState().activeRun.finished, false);
  assert.equal(readArchive(began.reportDate), null);
});


test('the /digest command registers and can start setup and a manual run', async () => {
  let definition = null;
  const messages = [];
  const agent = {
    session: { id: 'session-cmd' },
    async followup(message) {
      messages.push(message);
    },
  };
  const ctx = {
    get(name) {
      if (name === 'commands') {
        return {
          register(value) {
            definition = value;
            return () => {};
          },
        };
      }
      if (name === 'agents') return { get: (id) => (id === 'session-cmd' ? agent : null) };
      return undefined;
    },
  };
  assert.equal(commandsModule.registerCommands(ctx), true);
  assert.equal(definition.name, 'digest');

  const setup = await definition.handler({ agent, rawInput: ' setup' });
  assert.equal(setup.kind, 'success');
  assert.equal(loadProfile().settings.targetSessionId, '');
  assert.equal(messages.length, 1);
  assert.ok(messages[0].content[0].text.includes('AI 日报首次设置'));
  assert.ok(messages[0].content[0].text.includes('complete: true'));

  const configured = applyConfigPatch(
    loadProfile(),
    { settings: { includeGithub: false, schedule: { time: '23:59:00', timeZone: 'UTC' } } },
    { sessionId: 'session-cmd' },
  );
  saveProfile(configured.profile);

  const run = await definition.handler({ agent, rawInput: ' run' });
  assert.equal(run.kind, 'success');
  assert.equal(messages.length, 2);
  assert.ok(messages[1].content[0].text.includes('日报任务'));

  const today = localDateString(new Date(), loadProfile().settings.schedule.timeZone);
  const finished = loadState();
  finished.activeRun = {
    id: 'finished-run',
    runDate: today,
    reportDate: addDateDays(today, -1),
    finished: true,
  };
  saveState(finished);
  const rerun = await definition.handler({ agent, rawInput: ' run' });
  assert.equal(rerun.kind, 'success');
  assert.equal(messages.length, 3);
  assert.equal(loadState().activeRun, null);

  const status = await definition.handler({ agent, rawInput: ' status' });
  assert.equal(status.kind, 'success');
  assert.match(status.text, /AI 日报/);
  assert.match(status.text, /目标会话：session-cmd/);
});

test('web overview exposes report metadata and lazy-loads older report bodies', async () => {
  const now = new Date('2026-12-23T10:00:00Z');
  const configured = applyConfigPatch(
    defaultProfile(),
    {
      user: { about: 'test reader' },
      settings: {
        includeGithub: false,
        newsMin: 6,
        newsMax: 8,
        maxChars: 20000,
        schedule: { time: '08:30:00', timeZone: 'Asia/Shanghai' },
      },
      topics: [{ text: 'AI', weight: 2 }],
    },
    { sessionId: 'session-web', complete: true },
  );
  saveProfile(configured.profile);

  const date = '2026-12-22';
  const report = '# 2026-12-22 AI 日报\n\n## 正文\n1. **测试** — 一条内容';
  const olderDate = '2026-12-21';
  const olderReport = '# 2026-12-21 AI 日报\n\n## 正文\n1. **旧内容** — 一条旧内容';
  fs.mkdirSync(pathsModule.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(pathsModule.reportPath(olderDate), olderReport);
  fs.writeFileSync(pathsModule.reportPath(date), report);
  writeArchive({
    date,
    news: [{ title: '测试', url: 'https://example.com/test', source: 'example.com', summary: '摘要' }],
    projects: ['foo/bar'],
  });
  const state = loadState();
  state.lastAutoRunDate = '2026-12-23';
  state.lastFinished = {
    runDate: '2026-12-23',
    reportDate: date,
    finishedAt: '2026-12-23T03:54:21.326Z',
    newsCount: 1,
    projectCount: 1,
    reportChars: charLength(report),
  };
  saveState(state);

  const overview = webApiModule.buildOverview({ now });
  assert.equal(overview.configured, true);
  assert.equal(overview.reports.length, 2);
  assert.equal(overview.reports[0].date, date);
  assert.equal(overview.reports[0].newsCount, 1);
  assert.equal(overview.reports[0].projectCount, 1);
  assert.equal(overview.reports[0].chars, charLength(report));
  assert.equal(overview.reports[0].report, report);
  assert.equal(overview.reports[1].date, olderDate);
  assert.equal(overview.reports[1].report, undefined);
  assert.equal(overview.runtime.nextRun.date, '2026-12-24');
  assert.equal(overview.runtime.nextRun.time, '08:30');
  assert.equal(overview.runtime.nextRun.dayOffset, 1);

  const routes = [];
  const ctx = {
    inject(services, callback) {
      assert.deepEqual(services, ['connection']);
      callback({
        get(name) {
          if (name !== 'connection') return undefined;
          return {
            fetch: {
              register(options) {
                routes.push(options);
                return () => {};
              },
            },
          };
        },
        effect(fn) {
          return fn();
        },
      });
    },
  };
  assert.equal(webApiModule.registerWebApi(ctx), true);
  assert.equal(routes.length, 6);
  const route = routes.find((entry) => entry.path === '/api/ai-daily-digest/overview');
  assert.ok(route);
  assert.equal(route.path, '/api/ai-daily-digest/overview');
  assert.deepEqual(route.methods, ['POST']);
  const response = await route.fetch(
    new Request('http://127.0.0.1/api/ai-daily-digest/overview', { method: 'POST', body: '{}' }),
  );
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.value.reports[0].date, date);
  assert.equal(payload.value.reports[1].report, undefined);

  const reportRoute = routes.find((entry) => entry.path === '/api/ai-daily-digest/report');
  assert.ok(reportRoute);
  const olderResponse = await reportRoute.fetch(
    new Request('http://127.0.0.1/api/ai-daily-digest/report', {
      method: 'POST',
      body: JSON.stringify({ date: olderDate }),
    }),
  );
  assert.equal(olderResponse.status, 200);
  const olderPayload = await olderResponse.json();
  assert.equal(olderPayload.ok, true);
  assert.equal(olderPayload.value.report, olderReport);

  const missingResponse = await reportRoute.fetch(
    new Request('http://127.0.0.1/api/ai-daily-digest/report', {
      method: 'POST',
      body: JSON.stringify({ date: '2020-01-01' }),
    }),
  );
  assert.equal(missingResponse.status, 404);
});
