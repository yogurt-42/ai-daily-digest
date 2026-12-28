import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-digest-versioning-test-'));
process.env.AI_DAILY_DIGEST_HOME = home;
process.env.DSH_PROFILE = 'test';

const paths = await import('../lib/paths.js');
const archive = await import('../lib/archive.js');
const webApi = await import('../lib/web-api.js');

beforeEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
});

function writeReportFile(date, version) {
  fs.mkdirSync(paths.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(paths.reportPath(date, version), `report v${version}`);
}

test('report versions start at zero and increment after existing reports', () => {
  const date = '2026-12-24';
  assert.equal(archive.nextReportVersion(date), 0);

  writeReportFile(date, 0);
  assert.equal(archive.nextReportVersion(date), 1);

  writeReportFile(date, 1);
  assert.deepEqual(archive.listReportVersions(date), [0, 1]);
  assert.equal(archive.nextReportVersion(date), 2);
});

test('recentArchives includes same-day earlier versions and every version of previous days', () => {
  const previous = '2026-12-23';
  const date = '2026-12-24';
  const item = (title, url) => ({
    title,
    url,
    source: 'example.com',
    summary: '摘要',
  });

  archive.writeArchive({
    date: previous,
    version: 0,
    news: [item('prev v0', 'https://example.com/prev-0')],
    projects: [],
  });
  archive.writeArchive({
    date: previous,
    version: 1,
    news: [item('prev v1', 'https://example.com/prev-1')],
    projects: [],
  });
  archive.writeArchive({
    date,
    version: 0,
    news: [item('same v0', 'https://example.com/same-0')],
    projects: [],
  });
  archive.writeArchive({
    date,
    version: 1,
    news: [item('same v1', 'https://example.com/same-1')],
    projects: [],
  });
  archive.writeArchive({
    date,
    version: 2,
    news: [item('same v2', 'https://example.com/same-2')],
    projects: [],
  });

  const forSecondVersion = archive
    .recentArchives(date, 1, { beforeVersion: 2 })
    .map((entry) => entry.news[0].title)
    .sort();
  assert.deepEqual(forSecondVersion, ['prev v0', 'prev v1', 'same v0', 'same v1']);

  const forFollowingDay = archive
    .recentArchives('2026-12-25', 1, { beforeVersion: 0 })
    .map((entry) => entry.news[0].title)
    .sort();
  assert.deepEqual(forFollowingDay, ['same v0', 'same v1', 'same v2']);
});

test('raw search records are isolated by report version', () => {
  const date = '2026-12-24';
  archive.appendRawEntry({
    date,
    version: 0,
    entry: { round: 1, source: 'news', queries: ['v0'], candidates: [] },
  });
  archive.appendRawEntry({
    date,
    version: 1,
    entry: { round: 1, source: 'news', queries: ['v1'], candidates: [] },
  });

  assert.equal(archive.readRaw(date, 0).length, 1);
  assert.equal(archive.readRaw(date, 1).length, 1);
  assert.equal(archive.readRaw(date, 0)[0].queries[0], 'v0');
  assert.equal(archive.readRaw(date, 1)[0].queries[0], 'v1');
});

test('cleanup removes every version of an expired report date', () => {
  fs.mkdirSync(paths.REPORTS_DIR, { recursive: true });
  for (const name of ['2026-12-30.md', '2026-12-30-1.md', '2026-12-31.md']) {
    fs.writeFileSync(path.join(paths.REPORTS_DIR, name), 'report');
  }

  archive.cleanupOldRecords('2026-12-31', 1);

  assert.equal(fs.existsSync(path.join(paths.REPORTS_DIR, '2026-12-30.md')), false);
  assert.equal(fs.existsSync(path.join(paths.REPORTS_DIR, '2026-12-30-1.md')), false);
  assert.equal(fs.existsSync(path.join(paths.REPORTS_DIR, '2026-12-31.md')), true);
});

test('web overview lists every report version and reads them separately', () => {
  const date = '2026-12-24';
  writeReportFile(date, 0);
  writeReportFile(date, 1);

  const reports = webApi.listReports(10, {
    lastFinished: {
      reportDate: date,
      version: 1,
      finishedAt: '2026-12-25T03:00:00.000Z',
      newsCount: 2,
      projectCount: 1,
    },
  });

  assert.deepEqual(
    reports.map((report) => [report.date, report.version]),
    [
      [date, 1],
      [date, 0],
    ],
  );
  assert.equal(reports[0].report, 'report v1');
  assert.equal(webApi.readReportBody(date, 0), 'report v0');
  assert.equal(webApi.readReportBody(date, 1), 'report v1');
  assert.equal(webApi.readReportBody(date, 2), null);
});

test('report history limits dates instead of files', () => {
  for (const version of [0, 1, 2]) writeReportFile('2026-12-24', version);
  writeReportFile('2026-12-23', 0);

  const oneDate = webApi.listReports(1, {});
  assert.deepEqual(
    oneDate.map((report) => [report.date, report.version]),
    [
      ['2026-12-24', 2],
      ['2026-12-24', 1],
      ['2026-12-24', 0],
    ],
  );

  const twoDates = webApi.listReports(2, {});
  assert.deepEqual(
    [...new Set(twoDates.map((report) => report.date))],
    ['2026-12-24', '2026-12-23'],
  );
  assert.equal(twoDates.length, 4);
});
