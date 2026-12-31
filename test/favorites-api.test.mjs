import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-favorites-api-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';

const archive = await import('../lib/archive.js');
const favorites = await import('../lib/favorites.js');
const paths = await import('../lib/paths.js');
const webApi = await import('../lib/web-api.js');

beforeEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
});

function registerRoutes() {
  const routes = [];
  const ctx = {
    inject(services, callback) {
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
  assert.equal(webApi.registerWebApi(ctx), true);
  return Object.fromEntries(routes.map((route) => [route.path, route]));
}

async function call(route, body) {
  const response = await route.fetch(new Request(`http://127.0.0.1${route.path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));
  return { status: response.status, payload: await response.json() };
}

function writeProjectReport(date, repo, fact) {
  archive.writeArchive({ date, news: [], projects: [repo] });
  fs.mkdirSync(paths.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(paths.reportPath(date, 0), `1. **${repo}** — ${fact}\n   原文：[github.com](https://github.com/${repo})\n   评价：项目评价。`);
}

function writeNewsReport(date, title, url, fact) {
  archive.writeArchive({
    date,
    news: [{ title, url, source: 'example.com', summary: '新闻摘要' }],
    projects: [],
  });
  fs.mkdirSync(paths.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(paths.reportPath(date, 0), `1. **${title}** — ${fact}\n   原文：[example.com](${url})\n   评价：新闻评价。`);
}

test('favorite routes support add, duplicate add, search, ordering, notes, and deletion', async () => {
  const routes = registerRoutes();
  const projectDate = '2026-12-28';
  const newsDate = '2026-12-29';
  writeProjectReport(projectDate, 'FlameskyDexive/XEngine', '开源 3D 游戏引擎');
  writeNewsReport(newsDate, 'Alpha news', 'https://example.com/alpha', 'Alpha 发布');
  const projectId = favorites.favoriteId('project', 'FlameskyDexive/XEngine');
  const newsId = favorites.favoriteId('news', 'https://example.com/alpha');
  const add = routes['/api/ai-daily-digest/favorites/add'];
  const list = routes['/api/ai-daily-digest/favorites/list'];
  const note = routes['/api/ai-daily-digest/favorites/note'];
  const remove = routes['/api/ai-daily-digest/favorites/remove'];

  const addedProject = await call(add, { date: projectDate, version: 0, id: projectId });
  assert.equal(addedProject.status, 200);
  assert.equal(addedProject.payload.value.created, true);
  const duplicate = await call(add, { date: projectDate, version: 0, id: projectId });
  assert.equal(duplicate.payload.value.created, false);
  assert.equal((await call(add, { date: newsDate, version: 0, id: newsId })).payload.value.created, true);

  const ascending = await call(list, { order: 'asc' });
  assert.deepEqual(ascending.payload.value.items.map((item) => item.id), [projectId, newsId]);
  const descending = await call(list, { order: 'desc' });
  assert.deepEqual(descending.payload.value.items.map((item) => item.id), [newsId, projectId]);
  const game = await call(list, { query: '游戏' });
  assert.deepEqual(game.payload.value.items.map((item) => item.id), [projectId]);

  const savedNote = await call(note, { id: projectId, note: 'x'.repeat(4000) });
  assert.equal(savedNote.status, 200);
  assert.equal(savedNote.payload.value.favorite.note.length, 4000);
  const searchedNote = await call(list, { query: 'xxxx' });
  assert.deepEqual(searchedNote.payload.value.items.map((item) => item.id), [projectId]);
  const tooLong = await call(note, { id: projectId, note: 'x'.repeat(4001) });
  assert.equal(tooLong.status, 413);
  assert.equal(tooLong.payload.error.code, 'ai-digest/favorite-note-too-long');

  const removed = await call(remove, { id: projectId });
  assert.equal(removed.status, 200);
  assert.equal(removed.payload.value.removed, true);
  const repeatedDelete = await call(remove, { id: projectId });
  assert.equal(repeatedDelete.status, 404);
  const remaining = await call(list, {});
  assert.deepEqual(remaining.payload.value.items.map((item) => item.id), [newsId]);
});

test('favorite routes reject invalid JSON, invalid versions, and missing items', async () => {
  const routes = registerRoutes();
  const date = '2026-12-29';
  writeNewsReport(date, 'Alpha news', 'https://example.com/alpha', 'Alpha 发布');
  const add = routes['/api/ai-daily-digest/favorites/add'];
  const list = routes['/api/ai-daily-digest/favorites/list'];
  const note = routes['/api/ai-daily-digest/favorites/note'];

  const invalidJson = await call(list, '{');
  assert.equal(invalidJson.status, 400);
  assert.equal(invalidJson.payload.error.code, 'ai-digest/invalid-request');
  const invalidVersion = await call(add, {
    date,
    version: 'not-a-number',
    id: favorites.favoriteId('news', 'https://example.com/alpha'),
  });
  assert.equal(invalidVersion.status, 400);
  assert.equal(invalidVersion.payload.error.code, 'ai-digest/invalid-favorite-source');
  const missing = await call(add, { date, version: 0, id: 'news:missing' });
  assert.equal(missing.status, 404);
  assert.equal(missing.payload.error.code, 'ai-digest/favorite-item-not-found');
  const missingNote = await call(note, { id: 'news:missing', note: 'note' });
  assert.equal(missingNote.status, 404);
});

test('favorite routes reject non-HTTP(S) items and filter unsafe legacy links', async () => {
  const routes = registerRoutes();
  const date = '2026-12-29';
  archive.writeArchive({
    date,
    news: [{ title: 'Unsafe', url: 'javascript:alert(1)', source: 'unsafe', summary: '不安全' }],
    projects: [],
  });
  const add = routes['/api/ai-daily-digest/favorites/add'];
  const list = routes['/api/ai-daily-digest/favorites/list'];

  const rejected = await call(add, { date, version: 0, id: '' });
  assert.equal(rejected.status, 400);
  assert.equal(rejected.payload.error.code, 'ai-digest/invalid-favorite-item');
  assert.deepEqual(favorites.reportFavoriteItems(date, 0), []);

  fs.writeFileSync(path.join(home, 'favorites.json'), JSON.stringify({
    version: 1,
    items: [{
      id: 'news:legacy-unsafe',
      kind: 'news',
      title: 'Legacy unsafe',
      url: 'javascript:alert(1)',
      source: 'unsafe',
      summary: '',
      note: '',
      primarySource: { date, version: 0 },
      sources: [{ date, version: 0 }],
      searchContexts: {},
      favoritedAt: '2026-12-29T00:00:00.000Z',
      updatedAt: '2026-12-29T00:00:00.000Z',
    }],
  }));
  const filtered = await call(list, {});
  assert.deepEqual(filtered.payload.value.items, []);
});
