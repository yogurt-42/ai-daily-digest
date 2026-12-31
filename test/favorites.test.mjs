import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-favorites-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';

const archive = await import('../lib/archive.js');
const favorites = await import('../lib/favorites.js');
const paths = await import('../lib/paths.js');

beforeEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
});

function writeNews(date, version, title, url, summary = '摘要') {
  archive.writeArchive({
    date,
    version,
    news: [{ title, url, source: 'example.com', summary }],
    projects: [],
  });
}

test('favorite identities use canonical news URLs and case-insensitive repositories', () => {
  const a = favorites.favoriteId('news', 'https://www.example.com/story/?utm_source=x#part');
  const b = favorites.favoriteId('news', 'https://example.com/story');
  assert.equal(a, b);
  assert.equal(
    favorites.favoriteId('project', 'https://github.com/Foo/Bar.git'),
    favorites.favoriteId('project', 'foo/bar'),
  );
  assert.notEqual(a, favorites.favoriteId('project', 'foo/bar'));
});

test('adding a favorite keeps the clicked snapshot and reconciles every archived source', () => {
  writeNews('2026-12-29', 0, 'Earlier title', 'https://example.com/story?utm_source=x#old', '旧摘要');
  writeNews('2026-12-30', 1, 'Clicked title', 'https://example.com/story', '首次收藏摘要');
  writeNews('2026-12-31', 0, 'Later title', 'https://www.example.com/story/', '新摘要');
  const id = favorites.favoriteId('news', 'https://example.com/story');

  const added = favorites.addFavorite({
    date: '2026-12-30',
    version: 1,
    id,
    now: new Date('2026-12-31T02:00:00.000Z'),
  });
  assert.equal(added.created, true);
  assert.equal(added.favorite.title, 'Clicked title');
  assert.equal(added.favorite.summary, '首次收藏摘要');
  assert.deepEqual(added.favorite.primarySource, { date: '2026-12-30', version: 1 });
  assert.deepEqual(
    added.favorite.sources.map((source) => `${source.date}#${source.version}`).sort(),
    ['2026-12-29#0', '2026-12-30#1', '2026-12-31#0'],
  );

  const again = favorites.addFavorite({ date: '2026-12-31', version: 0, id });
  assert.equal(again.created, false);
  assert.equal(again.favorite.title, 'Clicked title');
  assert.deepEqual(again.favorite.primarySource, { date: '2026-12-30', version: 1 });
  assert.equal(favorites.reportFavoriteItems('2026-12-31', 0)[0].favorited, true);
});

test('new archive appearances append sources without moving the primary date or overwriting notes', () => {
  writeNews('2026-12-30', 0, 'Original', 'https://example.com/repeated', '原始摘要');
  const id = favorites.favoriteId('news', 'https://example.com/repeated');
  favorites.addFavorite({
    date: '2026-12-30',
    version: 0,
    id,
    now: new Date('2026-12-30T08:00:00.000Z'),
  });
  favorites.updateFavoriteNote(id, '保留这条批注');

  writeNews('2026-12-31', 0, 'Changed elsewhere', 'https://example.com/repeated?utm_medium=x', '变化摘要');
  const [item] = favorites.listFavorites();
  assert.equal(item.title, 'Original');
  assert.equal(item.summary, '原始摘要');
  assert.equal(item.note, '保留这条批注');
  assert.deepEqual(item.primarySource, { date: '2026-12-30', version: 0 });
  assert.equal(item.sources.length, 2);
});

test('project favorites, multi-term search, and date/time ordering work across reports', () => {
  archive.writeArchive({ date: '2026-12-29', news: [], projects: ['Foo/Bar'] });
  writeNews('2026-12-30', 0, 'Alpha launch', 'https://example.com/alpha', 'Launch summary');
  const project = favorites.addFavorite({
    date: '2026-12-29',
    version: 0,
    id: favorites.favoriteId('project', 'foo/bar'),
    now: new Date('2026-12-29T09:00:00.000Z'),
  }).favorite;
  const news = favorites.addFavorite({
    date: '2026-12-30',
    version: 0,
    id: favorites.favoriteId('news', 'https://example.com/alpha'),
    now: new Date('2026-12-30T09:00:00.000Z'),
  }).favorite;
  favorites.updateFavoriteNote(news.id, '需要 复盘\n第二行');
  favorites.updateFavoriteNote(project.id, 'repository note');

  assert.deepEqual(
    favorites.listFavorites({ order: 'asc' }).map((item) => item.kind),
    ['project', 'news'],
  );
  assert.deepEqual(
    favorites.listFavorites({ order: 'desc' }).map((item) => item.kind),
    ['news', 'project'],
  );
  assert.deepEqual(
    favorites.listFavorites({ query: 'ALPHA 复盘' }).map((item) => item.id),
    [news.id],
  );
  assert.equal(favorites.listFavorites({ query: '第二行' })[0].note, '需要 复盘\n第二行');
  assert.equal(favorites.listFavorites({ query: 'no match' }).length, 0);
});

test('removing a favorite permanently deletes its note and source record', () => {
  writeNews('2026-12-30', 0, 'Delete me', 'https://example.com/delete');
  const id = favorites.favoriteId('news', 'https://example.com/delete');
  favorites.addFavorite({ date: '2026-12-30', version: 0, id });
  favorites.updateFavoriteNote(id, 'will be deleted');
  assert.deepEqual(favorites.removeFavorite(id), { removed: true });
  assert.equal(favorites.listFavorites().length, 0);
  assert.equal(favorites.reportFavoriteItems('2026-12-30', 0)[0].favorited, false);
  assert.throws(
    () => favorites.removeFavorite(id),
    (err) => err.code === 'ai-digest/favorite-not-found',
  );

  const readded = favorites.addFavorite({
    date: '2026-12-30',
    version: 0,
    id,
    now: new Date('2026-12-31T00:00:00.000Z'),
  });
  assert.equal(readded.created, true);
  assert.equal(readded.favorite.note, '');
});

test('report retention cleanup never removes favorite snapshots or their source history', () => {
  writeNews('2026-12-29', 0, 'Survives cleanup', 'https://example.com/survives');
  const id = favorites.favoriteId('news', 'https://example.com/survives');
  favorites.addFavorite({ date: '2026-12-29', version: 0, id });
  archive.cleanupOldRecords('2026-12-31', 1);
  assert.equal(fs.existsSync(paths.reportPath('2026-12-29', 0)), false);

  const [item] = favorites.listFavorites();
  assert.equal(item.title, 'Survives cleanup');
  assert.deepEqual(item.primarySource, { date: '2026-12-29', version: 0 });
  assert.equal(item.sources.length, 1);
});

test('project search uses only its own report fact and evaluation context', () => {
  const date = '2026-12-28';
  archive.writeArchive({ date, news: [], projects: ['FlameskyDexive/XEngine'] });
  fs.mkdirSync(paths.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(paths.reportPath(date, 0), [
    '# 2026-12-28 AI 日报',
    '',
    '1. **FlameskyDexive/XEngine** — 开源纯 C# 3D 游戏引擎',
    '   原文：[github.com](https://github.com/FlameskyDexive/XEngine)',
    '   评价：引擎自带 Agent、ai-games 主题。',
    '',
    '2. **另一条新闻** — 与当前项目无关的搜索词不应串进来',
  ].join('\n'));
  const id = favorites.favoriteId('project', 'FlameskyDexive/XEngine');
  favorites.addFavorite({ date, version: 0, id });

  assert.deepEqual(favorites.listFavorites({ query: '游戏' }).map((item) => item.id), [id]);
  assert.deepEqual(favorites.listFavorites({ query: 'ai-games' }).map((item) => item.id), [id]);
  assert.equal(favorites.listFavorites({ query: '不应串进来' }).length, 0);
  assert.match(favorites.listFavorites()[0].searchContexts[`${date}#0`], /3D 游戏引擎/);
});

test('legacy favorites backfill searchable context and retain it after report cleanup', () => {
  const date = '2026-12-29';
  archive.writeArchive({ date, news: [], projects: ['legacy/game-engine'] });
  const id = favorites.favoriteId('project', 'legacy/game-engine');
  const added = favorites.addFavorite({ date, version: 0, id });
  assert.deepEqual(added.favorite.searchContexts, {});

  fs.mkdirSync(paths.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(paths.reportPath(date, 0), '1. **legacy/game-engine** — 游戏开发框架\n   评价：适合 AI 游戏原型。');
  assert.deepEqual(favorites.listFavorites({ query: '游戏' }).map((item) => item.id), [id]);

  archive.cleanupOldRecords('2026-12-31', 1);
  assert.equal(fs.existsSync(paths.reportPath(date, 0)), false);
  assert.deepEqual(favorites.listFavorites({ query: '游戏' }).map((item) => item.id), [id]);
});

test('last news context stops before the report-level trailing question', () => {
  const date = '2026-12-30';
  writeNews(date, 0, 'Unrelated news', 'https://example.com/unrelated');
  fs.mkdirSync(paths.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(paths.reportPath(date, 0), [
    '1. **Unrelated news** — 一条普通新闻',
    '   原文：[example.com](https://example.com/unrelated)',
    '   评价：与量子计算无关。',
    '',
    '要不要临时关注量子计算？',
  ].join('\n'));
  const id = favorites.favoriteId('news', 'https://example.com/unrelated');
  favorites.addFavorite({ date, version: 0, id });

  assert.deepEqual(favorites.listFavorites({ query: '普通新闻' }).map((item) => item.id), [id]);
  assert.equal(favorites.listFavorites({ query: '要不要临时关注' }).length, 0);
  assert.doesNotMatch(favorites.listFavorites()[0].searchContexts[`${date}#0`], /量子计算？/);
});

test('last project context stops before the report-level trailing question', () => {
  const date = '2026-12-30';
  archive.writeArchive({ date, news: [], projects: ['owner/project'] });
  fs.mkdirSync(paths.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(paths.reportPath(date, 0), [
    '1. **owner/project** — 一个普通项目',
    '   原文：[github.com](https://github.com/owner/project)',
    '   评价：项目本身与主题无关。',
    '',
    '要不要临时关注量子计算？',
  ].join('\n'));
  const id = favorites.favoriteId('project', 'owner/project');
  favorites.addFavorite({ date, version: 0, id });

  assert.deepEqual(favorites.listFavorites({ query: '普通项目' }).map((item) => item.id), [id]);
  assert.equal(favorites.listFavorites({ query: '要不要临时关注' }).length, 0);
  assert.doesNotMatch(favorites.listFavorites()[0].searchContexts[`${date}#0`], /量子计算？/);
});

test('favorite identities and archived entries reject non-HTTP(S) URLs', () => {
  assert.equal(favorites.favoriteId('news', 'javascript:alert(1)'), '');
  assert.equal(favorites.favoriteId('news', 'ftp://example.com/file'), '');
  assert.ok(favorites.favoriteId('news', 'https://example.com/safe'));
  const date = '2026-12-30';
  archive.writeArchive({
    date,
    news: [{ title: 'Unsafe', url: 'javascript:alert(1)', source: 'unsafe', summary: '不安全' }],
    projects: [],
  });

  assert.deepEqual(favorites.reportFavoriteItems(date, 0), []);
  assert.throws(
    () => favorites.addFavorite({ date, version: 0, id: '' }),
    (err) => err.code === 'ai-digest/invalid-favorite-item',
  );
});

test('note validation rejects non-strings and overlong annotations', () => {
  writeNews('2026-12-30', 0, 'Notes', 'https://example.com/notes');
  const id = favorites.favoriteId('news', 'https://example.com/notes');
  favorites.addFavorite({ date: '2026-12-30', version: 0, id });
  assert.throws(() => favorites.updateFavoriteNote(id, undefined), /note to be a string/);
  assert.throws(
    () => favorites.updateFavoriteNote(id, 'x'.repeat(favorites.MAX_FAVORITE_NOTE_CHARS + 1)),
    (err) => err.code === 'ai-digest/favorite-note-too-long',
  );
});
