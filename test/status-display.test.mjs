import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-status-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';
process.env.GITHUB_TOKEN = '';
process.env.GH_TOKEN = '';

const profileModule = await import('../lib/profile.js');
const stateModule = await import('../lib/state.js');
const commandsModule = await import('../lib/commands.js');
const webApiModule = await import('../lib/web-api.js');
const { applyConfigPatch, defaultProfile, saveProfile } = profileModule;
const { loadState, saveState } = stateModule;
const { statusText } = commandsModule.__test__;

beforeEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
});

function configure() {
  const saved = applyConfigPatch(
    defaultProfile(),
    {
      user: { about: 'status test' },
      settings: {
        includeGithub: false,
        newsMin: 1,
        newsMax: 2,
        schedule: { time: '23:59:00', timeZone: 'UTC' },
      },
    },
    { sessionId: 'session-test', complete: true },
  );
  saveProfile(saved.profile);
}

test('/digest status shows partial outcomes and their warnings', () => {
  configure();
  const state = loadState();
  state.lastRunOutcome = 'partial';
  state.lastFinished = {
    runDate: '2026-12-28',
    reportDate: '2026-12-28',
    version: 0,
    finishedAt: '2026-12-28T08:30:00.000Z',
    outcome: 'partial',
    warnings: ['1 个关注项目追踪失败'],
    newsCount: 1,
    projectCount: 0,
    reportChars: 40,
  };
  saveState(state);

  const text = statusText();
  assert.match(text, /最近结果：部分成功/);
  assert.match(text, /1 个关注项目追踪失败/);
});

test('/digest status shows failed outcomes with retry classification', () => {
  configure();
  const state = loadState();
  state.lastRunOutcome = 'failed';
  state.lastAutoRunError = '目标会话已归档';
  state.lastAutoFailure = {
    code: 'TARGET_ARCHIVED',
    class: 'config',
    retryable: false,
    message: '目标会话已归档，无法接收日报。',
  };
  saveState(state);

  const text = statusText();
  assert.match(text, /最近结果：失败/);
  assert.match(text, /失败原因：目标会话已归档，无法接收日报。/);
  assert.match(text, /自动重试：不会自动重试（配置类）/);
});

test('/digest status labels timeout failures explicitly', () => {
  configure();
  const state = loadState();
  state.lastRunOutcome = 'failed';
  state.lastAutoFailure = {
    code: 'RUN_TIMEOUT',
    class: 'timeout',
    retryable: true,
    message: '触发后 60 分钟仍未提交',
  };
  saveState(state);

  const text = statusText();
  assert.match(text, /自动重试：会自动重试（超时类）/);
});

test('the web overview exposes outcome and failure classification', () => {
  configure();
  const state = loadState();
  state.lastRunOutcome = 'failed';
  state.lastAutoFailure = {
    code: 'TARGET_ARCHIVED',
    class: 'config',
    retryable: false,
    message: '目标会话已归档',
  };
  saveState(state);

  const overview = webApiModule.buildOverview({ now: new Date('2026-12-28T08:00:00.000Z') });
  assert.equal(overview.runtime.lastRunOutcome, 'failed');
  assert.equal(overview.runtime.lastAutoFailure.code, 'TARGET_ARCHIVED');
  assert.equal(overview.runtime.lastAutoFailure.retryable, false);
});

test('the client has labels for partial and failed outcomes', () => {
  const source = fs.readFileSync(new URL('../client/client.js', import.meta.url), 'utf8');
  assert.match(source, /statusPartial: "部分成功"/);
  assert.match(source, /statusFailed: "失败"/);
});
