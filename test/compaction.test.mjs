import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-compaction-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';

const profileModule = await import('../lib/profile.js');
const runnerModule = await import('../lib/runner.js');
const { applyConfigPatch, defaultProfile, saveProfile } = profileModule;

beforeEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
});

function configureTarget() {
  const configured = applyConfigPatch(
    defaultProfile(),
    {
      user: { about: 'compaction test' },
      settings: {
        includeGithub: false,
        schedule: { time: '08:30:00', timeZone: 'UTC' },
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

test('runManual compacts the target before sending the wake message', async () => {
  configureTarget();
  const calls = [];
  const agent = fakeAgent(calls);
  const ctx = {
    get(name) {
      if (name === 'agents') return { get: (id) => (id === 'session-target' ? agent : null) };
      if (name === 'compaction') {
        return {
          async compactNow(target, signal) {
            assert.equal(target, agent);
            assert.equal(typeof signal?.aborted, 'boolean');
            calls.push('compact');
            return { shadowedSeqs: [1, 2], shadowedTokenCount: 123 };
          },
        };
      }
      return undefined;
    },
  };

  const result = await runnerModule.runManual(ctx);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.deepEqual(calls, ['compact', 'followup']);
});

test('runManual does not wake when pre-run compaction fails', async () => {
  configureTarget();
  const calls = [];
  const agent = fakeAgent(calls);
  const ctx = {
    get(name) {
      if (name === 'agents') return { get: (id) => (id === 'session-target' ? agent : null) };
      if (name === 'compaction') {
        return {
          async compactNow() {
            const error = new Error('target is busy');
            error.code = 'busy';
            throw error;
          },
        };
      }
      return undefined;
    },
  };

  const result = await runnerModule.runManual(ctx);
  assert.equal(result.ok, false);
  assert.equal(result.code, 'COMPACTION_FAILED');
  assert.deepEqual(calls, []);
});
