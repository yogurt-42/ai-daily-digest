import test from 'node:test';
import assert from 'node:assert/strict';

delete process.env.AI_DAILY_DIGEST_HOME;
delete process.env.AI_DAILY_DIGEST_DSH_HOME;
delete process.env.AI_DAILY_DIGEST_PROFILE;
process.env.DSH_HOME = '/tmp/ai-digest-env-dsh-home';
process.env.DSH_PROFILE = 'env-profile';

const paths = await import('../lib/paths.js');

test('profile paths follow the host profileContext', () => {
  const next = paths.configureProfilePaths({ home: '/tmp/host-dsh-home', profile: 'web' });
  assert.equal(next.pluginHome, '/tmp/host-dsh-home/ai-daily-digest/web');
  assert.equal(paths.PLUGIN_HOME, '/tmp/host-dsh-home/ai-daily-digest/web');
  assert.equal(paths.DSH_PROFILE, 'web');
  assert.equal(paths.STATE_FILE, '/tmp/host-dsh-home/ai-daily-digest/web/state.json');
});

test('a missing host profile falls back to the web profile and the DSH home', () => {
  delete process.env.DSH_PROFILE;
  const next = paths.configureProfilePaths();
  assert.equal(next.profileName, 'web');
  assert.equal(next.pluginHome, '/tmp/ai-digest-env-dsh-home/ai-daily-digest/web');
});
