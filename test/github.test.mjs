import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-github-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';
process.env.GITHUB_TOKEN = '';
process.env.GH_TOKEN = '';

const githubModule = await import('../lib/github.js');
const {
  GithubError,
  checkProject,
  fetchLatestCommit,
  fetchLatestRelease,
  normalizeRepoItem,
  searchRepositories,
} = githubModule;

function response(data, { status = 200, headers = {} } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    async text() {
      return JSON.stringify(data);
    },
  };
}

function release(tag) {
  return {
    tag_name: tag,
    name: `Release ${tag}`,
    html_url: `https://github.com/owner/repo/releases/tag/${tag}`,
    published_at: '2026-12-28T00:00:00Z',
  };
}

function commit(sha, message = 'feat: test') {
  return {
    sha,
    html_url: `https://github.com/owner/repo/commit/${sha}`,
    commit: {
      message: `${message}\n\nbody`,
      author: { date: '2026-12-28T00:00:00Z' },
    },
  };
}

test('GitHub release and commit probes map API responses', async () => {
  const original = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    if (String(url).includes('/releases/latest')) return response(release('v1.2.3'));
    if (String(url).includes('/commits?per_page=1')) return response([commit('abc123', 'feat: first line')]);
    throw new Error(`unexpected URL: ${url}`);
  };
  try {
    const latestRelease = await fetchLatestRelease('owner/repo');
    const latestCommit = await fetchLatestCommit('owner/repo');
    assert.equal(latestRelease.tag, 'v1.2.3');
    assert.equal(latestRelease.name, 'Release v1.2.3');
    assert.equal(latestRelease.url, 'https://github.com/owner/repo/releases/tag/v1.2.3');
    assert.equal(latestCommit.sha, 'abc123');
    assert.equal(latestCommit.message, 'feat: first line');
    assert.equal(latestCommit.date, '2026-12-28T00:00:00Z');
    assert.equal(seen.length, 2);
  } finally {
    globalThis.fetch = original;
  }
});

test('checkProject establishes a baseline, reports updates, and settles to quiet', async () => {
  const original = globalThis.fetch;
  let currentTag = 'v1.0.0';
  let currentSha = '111111';
  globalThis.fetch = async (url) => {
    if (String(url).includes('/releases/latest')) return response(release(currentTag));
    if (String(url).includes('/commits?per_page=1')) return response([commit(currentSha)]);
    throw new Error(`unexpected URL: ${url}`);
  };
  try {
    const first = await checkProject('owner/repo', null, { runDate: '2026-12-28' });
    assert.equal(first.status, 'baseline');
    assert.equal(first.newBaseline.release.tag, 'v1.0.0');
    assert.equal(first.newBaseline.commit.sha, '111111');

    currentTag = 'v1.1.0';
    currentSha = '222222';
    const updated = await checkProject('owner/repo', first.newBaseline, { runDate: '2026-12-28' });
    assert.equal(updated.status, 'updated');
    assert.equal(updated.updateType, 'release+commit');
    assert.equal(updated.newBaseline.release.tag, 'v1.1.0');
    assert.equal(updated.newBaseline.commit.sha, '222222');

    const quiet = await checkProject('owner/repo', updated.newBaseline, { runDate: '2026-12-28' });
    assert.equal(quiet.status, 'quiet');
    assert.equal(quiet.updateType, '');
  } finally {
    globalThis.fetch = original;
  }
});

test('GitHub rate limits surface as structured GithubError codes', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    response(
      { message: 'API rate limit exceeded' },
      { status: 403, headers: { 'x-ratelimit-remaining': '0' } },
    );
  try {
    await assert.rejects(
      () => fetchLatestRelease('owner/repo'),
      (err) => {
        assert.ok(err instanceof GithubError);
        assert.equal(err.code, 'GITHUB_RATE_LIMITED');
        assert.equal(err.status, 403);
        return true;
      },
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('GitHub project normalization keeps star deltas and search metadata', async () => {
  const item = normalizeRepoItem(
    {
      full_name: 'owner/repo',
      html_url: 'https://github.com/owner/repo',
      description: 'a project',
      stargazers_count: 15,
      topics: ['ai', 'dsh'],
      language: 'JavaScript',
      pushed_at: '2026-12-27T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
    },
    { 'owner/repo': { stars: 10, date: '2026-12-27' } },
    '2026-12-28',
  );
  assert.equal(item.repo, 'owner/repo');
  assert.equal(item.stars, 15);
  assert.equal(item.starsSinceLast, 5);
  assert.deepEqual(item.topics, ['ai', 'dsh']);

  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    response({
      total_count: 1,
      items: [{ full_name: 'owner/repo', stargazers_count: 15 }],
    });
  try {
    const result = await searchRepositories('dsh', { perPage: 5 });
    assert.equal(result.totalCount, 1);
    assert.equal(result.items[0].full_name, 'owner/repo');
  } finally {
    globalThis.fetch = original;
  }
});
