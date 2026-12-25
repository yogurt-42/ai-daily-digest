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
const configModule = await import('../lib/plugin-config.js');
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

function fakeCompaction(calls) {
  return {
    async compactNow(target, signal) {
      assert.equal(target.session.id, 'session-target');
      assert.equal(typeof signal?.aborted, 'boolean');
      calls.push('compact');
      return { shadowedSeqs: [1, 2], shadowedTokenCount: 123 };
    },
  };
}

function fakeAgent(calls, compaction) {
  return {
    session: { id: 'session-target' },
    ctx: {
      get(name) {
        return name === 'compaction' ? compaction : undefined;
      },
    },
    async followup() {
      calls.push('followup');
    },
  };
}

function ctxFor(agent, { agentPresets } = {}) {
  return {
    get(name) {
      if (name === 'agents') return { get: (id) => (id === 'session-target' ? agent : null) };
      if (name === 'agentPresets') return agentPresets;
      if (name === 'compaction') {
        return {
          async compactNow() {
            throw new Error('host compaction must not be used');
          },
        };
      }
      return undefined;
    },
  };
}

function enabledConfig() {
  return { compactBeforeRun: { get: () => true } };
}

test('runManual skips pre-run compaction by default', async () => {
  configureTarget();
  const calls = [];
  let presetLookups = 0;
  const agent = fakeAgent(calls, fakeCompaction(calls));
  const agentPresets = {
    serviceFor() {
      presetLookups += 1;
      return fakeCompaction(calls);
    },
  };
  const result = await runnerModule.runManual(ctxFor(agent, { agentPresets }));
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(presetLookups, 0);
  assert.deepEqual(calls, ['followup']);
});

test('runManual compacts through the target agent preset when the setting is enabled', async () => {
  configureTarget();
  const calls = [];
  const agent = fakeAgent(calls, null);
  let presetLookups = 0;
  const agentPresets = {
    serviceFor(target, serviceName) {
      presetLookups += 1;
      assert.equal(target, agent);
      assert.equal(serviceName, 'compaction');
      return fakeCompaction(calls);
    },
  };
  const result = await runnerModule.runManual(ctxFor(agent, { agentPresets }), enabledConfig());
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(presetLookups, 1);
  assert.deepEqual(calls, ['compact', 'followup']);
});

test('runManual falls back to the agent context compaction service', async () => {
  configureTarget();
  const calls = [];
  const agent = fakeAgent(calls, fakeCompaction(calls));
  const result = await runnerModule.runManual(ctxFor(agent), enabledConfig());
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.deepEqual(calls, ['compact', 'followup']);
});

test('runManual does not wake when enabled pre-run compaction fails', async () => {
  configureTarget();
  const calls = [];
  const agent = fakeAgent(calls, null);
  const agentPresets = {
    serviceFor() {
      return {
        async compactNow() {
          const error = new Error('target is busy');
          error.code = 'busy';
          throw error;
        },
      };
    },
  };
  const result = await runnerModule.runManual(ctxFor(agent, { agentPresets }), enabledConfig());
  assert.equal(result.ok, false);
  assert.equal(result.code, 'COMPACTION_FAILED');
  assert.deepEqual(calls, []);
});

test('runManual continues without compaction when no compaction service is reachable', async () => {
  configureTarget();
  const calls = [];
  const agent = fakeAgent(calls, null);
  const result = await runnerModule.runManual(ctxFor(agent), enabledConfig());
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.deepEqual(calls, ['followup']);
});

test('compaction config reads volatile and plain values safely', () => {
  assert.equal(configModule.compactionEnabled(undefined), false);
  assert.equal(configModule.compactionEnabled({ compactBeforeRun: { get: () => true } }), true);
  assert.equal(configModule.compactionEnabled({ compactBeforeRun: false }), false);
  assert.equal(configModule.compactionEnabled({ compactBeforeRun: true }), true);
  assert.equal(
    configModule.compactionEnabled({
      compactBeforeRun: {
        get() {
          throw new Error('not ready');
        },
      },
    }),
    false,
  );
});
