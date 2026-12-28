import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-selfcheck-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';
process.env.GITHUB_TOKEN = '';
process.env.GH_TOKEN = '';

const toolsModule = await import('../lib/tools.js');
const searchModule = await import('../lib/search.js');
const promptsModule = await import('../lib/prompts.js');

const { createToolDefinitions } = toolsModule;
const { searchNews } = searchModule;

function githubResponse(totalCount = 1) {
  return {
    ok: true,
    status: 200,
    headers: new Headers(),
    async text() {
      return JSON.stringify({ total_count: totalCount, items: [] });
    },
  };
}

function webSearch(sources) {
  return {
    name: 'Test Search',
    async search() {
      return { sources };
    },
  };
}

function toolMap(web) {
  const ctx = {
    get(name) {
      return name === 'web' ? web : undefined;
    },
  };
  return Object.fromEntries(createToolDefinitions(ctx).map((tool) => [tool.name, tool]));
}

test('self-check reports search provider, result count, and GitHub connectivity', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => githubResponse(3);
  try {
    const tools = toolMap(
      webSearch([
        { url: 'https://example.com/story', title: 'Story', snippet: 'A result' },
      ]),
    );
    const result = await tools.ai_digest_self_check.execute({}, {});
    assert.equal(result.ok, true);
    assert.equal(result.search.provider, 'Test Search');
    assert.equal(result.search.ok, true);
    assert.equal(result.search.resultCount, 1);
    assert.equal(result.search.error, '');
    assert.equal(result.github.ok, true);
    assert.equal(result.github.resultCount, 3);
    assert.equal(result.githubToken.present, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('self-check reports a missing host search provider without a fake success', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => githubResponse();
  try {
    const tools = toolMap(undefined);
    const result = await tools.ai_digest_self_check.execute({}, {});
    assert.equal(result.ok, true);
    assert.equal(result.search.available, false);
    assert.equal(result.search.ok, false);
    assert.match(result.search.error, /web 搜索服务不可用/);
    assert.match(result.search.advice, /搜索提供方|搜索配置/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('self-check reports a GitHub failure without throwing', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('network down');
  };
  try {
    const tools = toolMap(webSearch([{ url: 'https://example.com/story', title: 'Story' }]));
    const result = await tools.ai_digest_self_check.execute({}, {});
    assert.equal(result.search.ok, true);
    assert.equal(result.github.ok, false);
    assert.match(result.github.error, /network down/);
    assert.match(result.github.advice, /GitHub 检查失败/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('search candidates keep fetch time and the run guide requests source links', async () => {
  const result = await searchNews(
    {
      get(name) {
        if (name !== 'web') return undefined;
        return webSearch([
          {
            url: 'https://example.com/story',
            title: 'Story',
            snippet: 'A result',
          },
        ]);
      },
    },
    { queries: ['test'], perQuery: 1 },
  );
  assert.equal(result.candidates.length, 1);
  assert.equal(Number.isNaN(Date.parse(result.candidates[0].fetchedAt)), false);

  const guide = promptsModule.buildRunGuide({});
  assert.match(guide, /原文：\[/);
  assert.match(guide, /fetchedAt/);

  const onboarding = promptsModule.buildOnboardingPrompt();
  assert.match(onboarding, /ai_digest_self_check/);
});

test('self-check turns a search timeout into a warning', async () => {
  const originalFetch = globalThis.fetch;
  const originalTimeout = AbortSignal.timeout;
  let timeoutCalls = 0;
  AbortSignal.timeout = (...args) => {
    timeoutCalls += 1;
    return timeoutCalls === 1 ? AbortSignal.abort() : originalTimeout.call(AbortSignal, ...args);
  };
  globalThis.fetch = async () => githubResponse();
  try {
    const tools = toolMap({
      name: 'Slow Search',
      async search(_query, signal) {
        if (signal?.aborted) {
          const err = new Error('The operation was aborted due to timeout');
          err.name = 'TimeoutError';
          throw err;
        }
        return { sources: [] };
      },
    });
    const result = await tools.ai_digest_self_check.execute({}, {});
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.search.ok, false);
    assert.match(result.search.error, /超时/);
    assert.equal(result.github.ok, true);
  } finally {
    globalThis.fetch = originalFetch;
    AbortSignal.timeout = originalTimeout;
  }
});
