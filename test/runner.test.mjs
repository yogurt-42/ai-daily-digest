import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-runner-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';
process.env.GITHUB_TOKEN = '';
process.env.GH_TOKEN = '';

const profileModule = await import('../lib/profile.js');
const runnerModule = await import('../lib/runner.js');
const stateModule = await import('../lib/state.js');
const pathsModule = await import('../lib/paths.js');
const utilModule = await import('../lib/util.js');

const { applyConfigPatch, defaultProfile, saveProfile } = profileModule;
const { autoTick } = runnerModule;
const { loadState } = stateModule;
const { localDateString } = utilModule;

beforeEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
});

function configureTarget() {
  const configured = applyConfigPatch(
    defaultProfile(),
    {
      user: { about: 'runner test' },
      settings: {
        includeGithub: false,
        schedule: { enabled: true, time: '00:00:00', timeZone: 'UTC' },
      },
    },
    { sessionId: 'session-target', complete: true },
  );
  saveProfile(configured.profile);
}

function fakeAgent(calls) {
  return {
    session: { id: 'session-target' },
    async followup() {
      calls.push('followup');
    },
  };
}

function ctxFor(agent) {
  return {
    get(name) {
      if (name === 'agents') return { get: (id) => (id === 'session-target' ? agent : null) };
      return undefined;
    },
  };
}

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 30));
}

test('autoTick records a trigger without marking the digest successful', async () => {
  configureTarget();
  const calls = [];
  const ctx = ctxFor(fakeAgent(calls));
  const runDate = localDateString(new Date(), 'UTC');

  autoTick(ctx, undefined);
  await flush();

  let state = loadState();
  assert.deepEqual(calls, ['followup']);
  assert.equal(state.lastAutoTriggerDate, runDate);
  assert.equal(state.lastAutoRunDate, null);
  assert.equal(state.lastAutoRunError, null);
  assert.equal(state.autoAttempts, 0);

  autoTick(ctx, undefined);
  await flush();
  state = loadState();
  assert.deepEqual(calls, ['followup']);
});

test('autoTick records wake failure without marking a run complete', async () => {
  configureTarget();
  autoTick(ctxFor(null), undefined);
  await flush();

  const state = loadState();
  assert.equal(state.lastAutoTriggerDate, null);
  assert.equal(state.lastAutoRunDate, null);
  assert.match(state.lastAutoRunError, /无法唤醒/);
  assert.equal(state.lastAutoAttemptDate, localDateString(new Date(), 'UTC'));
  assert.equal(state.lastRunOutcome, 'failed');
  assert.equal(state.lastAutoFailure.code, 'NO_SESSION');
  assert.equal(state.lastAutoFailure.class, 'delivery');
  assert.equal(state.lastAutoFailure.retryable, true);
});

test('autoTick records classified non-retryable wake failures and stops retrying', async () => {
  configureTarget();
  const ctx = {
    get(name) {
      if (name === 'workspaceRegistry') {
        return { archivedSessionIds: new Set(['session-target']) };
      }
      return undefined;
    },
  };

  autoTick(ctx, undefined);
  await flush();
  let state = loadState();
  assert.equal(state.lastRunOutcome, 'failed');
  assert.equal(state.lastAutoFailure.code, 'TARGET_ARCHIVED');
  assert.equal(state.lastAutoFailure.class, 'config');
  assert.equal(state.lastAutoFailure.retryable, false);
  assert.equal(state.autoAttempts, 3);
  const attemptedAt = state.lastAutoAttemptAt;

  autoTick(ctx, undefined);
  await flush();
  state = loadState();
  assert.equal(state.autoAttempts, 3);
  assert.equal(state.lastAutoAttemptAt, attemptedAt);
});

test('legacy state migrates the wake date into the trigger field', () => {
  fs.mkdirSync(path.dirname(pathsModule.STATE_FILE), { recursive: true });
  fs.writeFileSync(
    pathsModule.STATE_FILE,
    JSON.stringify({
      lastAutoRunDate: '2026-12-27',
      lastAutoRunAt: '2026-12-27T00:00:00.000Z',
      lastFinished: {
        runDate: '2026-12-26',
        finishedAt: '2026-12-26T00:10:00.000Z',
      },
    }),
  );

  const state = loadState();
  assert.equal(state.lastAutoTriggerDate, '2026-12-27');
  assert.equal(state.lastAutoRunDate, '2026-12-26');
  assert.equal(state.lastAutoRunAt, '2026-12-26T00:10:00.000Z');
});
