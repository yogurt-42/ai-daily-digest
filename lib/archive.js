import fs from 'node:fs';
import path from 'node:path';
import {
  ARCHIVE_DIR,
  RAW_DIR,
  REPORTS_DIR,
  RUNS_DIR,
  archiveJsonPath,
  archiveMdPath,
  rawJsonPath,
  rawMdPath,
  reportPath,
} from './paths.js';
import {
  addDateDays,
  canonicalUrl,
  normalizeRepo,
  normalizeTitle,
  readJsonFile,
  titleSimilarity,
  urlHost,
  writeJsonFile,
  writeTextFile,
} from './util.js';

const RECORD_FILE_PATTERN = /^(\d{4}-\d{2}-\d{2})(?:-(\d+))?\.(json|md)$/;

function versionsInDirectory(dir, date, extension) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const versions = new Set();
  for (const name of names) {
    const match = RECORD_FILE_PATTERN.exec(name);
    if (!match || match[1] !== date || match[3] !== extension) continue;
    versions.add(match[2] ? Number(match[2]) : 0);
  }
  return [...versions].sort((a, b) => a - b);
}

function oneLine(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function normalizeNewsItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = oneLine(raw.title);
  const url = oneLine(raw.url);
  if (!title || !url) return null;
  return {
    title,
    url,
    source: oneLine(raw.source) || urlHost(url),
    summary: oneLine(raw.summary),
    ...(raw.publishedAt ? { publishedAt: oneLine(raw.publishedAt) } : {}),
  };
}

export function normalizeArchive(raw, date) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const news = [];
  const seenUrls = new Set();
  for (const entry of Array.isArray(src.news) ? src.news : []) {
    const item = normalizeNewsItem(entry);
    if (!item) continue;
    const key = canonicalUrl(item.url) || normalizeTitle(item.title);
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    news.push(item);
  }
  const projects = [];
  const seenProjects = new Set();
  for (const entry of Array.isArray(src.projects) ? src.projects : []) {
    const repo = normalizeRepo(typeof entry === 'string' ? entry : entry?.repo);
    if (!repo) continue;
    const key = repo.toLowerCase();
    if (seenProjects.has(key)) continue;
    seenProjects.add(key);
    projects.push(repo);
  }
  return {
    version: 1,
    date: date || (typeof src.date === 'string' ? src.date : ''),
    news,
    projects,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
  };
}

export function readArchive(date, version = 0) {
  const raw = readJsonFile(archiveJsonPath(date, version), null);
  if (!raw) return null;
  return normalizeArchive(raw, date);
}

export function writeArchive({ date, news, projects, version = 0, now = new Date() }) {
  const archive = normalizeArchive({ news, projects, updatedAt: now.toISOString() }, date);
  writeJsonFile(archiveJsonPath(date, version), archive);
  writeTextFile(archiveMdPath(date, version), renderArchiveMd(archive));
  return archive;
}

export function renderArchiveMd(archive) {
  const lines = [`# ${archive.date} 日报留档`, ''];
  if (archive.news.length) {
    for (const item of archive.news) {
      const summary = oneLine(item.summary || item.title);
      const source = item.source ? `（${item.source}）` : '';
      lines.push(`- ${summary}${source}`);
    }
  }
  if (archive.projects.length) {
    for (const repo of archive.projects) lines.push(`- 项目：${repo}`);
  }
  if (!archive.news.length && !archive.projects.length) lines.push('（本期没有留档内容）');
  lines.push('');
  return lines.join('\n');
}

/** Read the archives that a report dated `reportDate` should dedupe against. */
export function recentArchives(reportDate, days, { beforeVersion = 0 } = {}) {
  const count = Math.max(0, Math.floor(Number(days) || 0));
  const limit = Number.isInteger(beforeVersion) && beforeVersion > 0 ? beforeVersion : 0;
  const archives = [];

  // Earlier versions of the same report date are deduped by default.
  for (const version of versionsInDirectory(ARCHIVE_DIR, reportDate, 'json')
    .filter((version) => version < limit)
    .sort((a, b) => b - a)) {
    const archive = readArchive(reportDate, version);
    if (archive) archives.push(archive);
  }

  // Every version of each previous date is included for subsequent days.
  for (let i = 1; i <= count; i += 1) {
    const date = addDateDays(reportDate, -i);
    for (const version of versionsInDirectory(ARCHIVE_DIR, date, 'json').sort((a, b) => b - a)) {
      const archive = readArchive(date, version);
      if (archive) archives.push(archive);
    }
  }
  return archives;
}

export function flattenArchives(archives) {
  return archives.flatMap((archive) =>
    archive.news.map((item) => ({
      date: archive.date,
      kind: 'news',
      ...item,
    })),
  );
}

export function findDuplicate(candidate, archives) {
  const kind = candidate?.kind === 'project' ? 'project' : 'news';
  if (kind === 'project') {
    const repo = normalizeRepo(candidate.repo || candidate.project || candidate.title || candidate.url);
    if (!repo) return null;
    const key = repo.toLowerCase();
    for (const archive of archives) {
      if (archive.projects.some((entry) => entry.toLowerCase() === key)) {
        return { type: 'project', date: archive.date, repo, reason: 'project' };
      }
    }
    return null;
  }

  const candidateUrl = canonicalUrl(candidate.url);
  const candidateTitle = normalizeTitle(candidate.title);
  let best = null;
  for (const archive of archives) {
    for (const item of archive.news) {
      let score = 0;
      let reason = '';
      if (candidateUrl && canonicalUrl(item.url) === candidateUrl) {
        score = 1;
        reason = 'url';
      } else if (candidateTitle && normalizeTitle(item.title) === candidateTitle) {
        score = 1;
        reason = 'title';
      } else {
        const similarity = titleSimilarity(candidate.title, item.title);
        if (similarity < 0.72) continue;
        score = similarity;
        reason = 'similar-title';
      }
      if (!best || score > best.score) {
        best = {
          type: 'news',
          date: archive.date,
          title: item.title,
          url: item.url,
          summary: item.summary,
          reason,
          score: Number(score.toFixed(2)),
        };
      }
    }
  }
  return best;
}

export function readRaw(date, version = 0) {
  const raw = readJsonFile(rawJsonPath(date, version), null);
  return Array.isArray(raw) ? raw : [];
}

export function appendRawEntry({ date, version = 0, entry }) {
  const entries = readRaw(date, version);
  entries.push(entry);
  writeJsonFile(rawJsonPath(date, version), entries);
  writeTextFile(rawMdPath(date, version), renderRawMd(date, entries));
  return entries;
}

export function renderRawMd(date, entries) {
  const lines = [`# ${date} 候选抓取记录`, ''];
  for (const entry of entries) {
    lines.push(`## 第 ${entry.round} 轮 · ${entry.source}`, '');
    if (Array.isArray(entry.queries) && entry.queries.length) {
      lines.push(`- 查询：${entry.queries.map(oneLine).join(' / ')}`);
    }
    if (entry.at) lines.push(`- 时间：${entry.at}`);
    if (Array.isArray(entry.errors) && entry.errors.length) {
      lines.push(`- 错误：${entry.errors.map((e) => oneLine(e.message || e)).join(' / ')}`);
    }
    lines.push('');
    for (const candidate of Array.isArray(entry.candidates) ? entry.candidates : []) {
      const title = oneLine(candidate.title || candidate.repo || candidate.url);
      const url = oneLine(candidate.url);
      lines.push(`- **${title}**${url ? ` — ${url}` : ''}`);
      if (candidate.repo && candidate.repo !== title) lines.push(`  - 仓库：${candidate.repo}`);
      if (candidate.source) lines.push(`  - 来源：${candidate.source}`);
      if (candidate.publishedAt) lines.push(`  - 时间：${oneLine(candidate.publishedAt)}`);
      if (candidate.snippet) lines.push(`  - 摘要：${oneLine(candidate.snippet)}`);
      if (candidate.description) lines.push(`  - 描述：${oneLine(candidate.description)}`);
      if (candidate.stars !== undefined && candidate.stars !== null) {
        const delta = candidate.starsSinceLast === null || candidate.starsSinceLast === undefined
          ? '（上次未知）'
          : `（较上次 ${candidate.starsSinceLast >= 0 ? '+' : ''}${candidate.starsSinceLast}）`;
        lines.push(`  - Stars：${candidate.stars}${delta}`);
      }
      if (candidate.duplicateOf) {
        lines.push(`  - 可能重复：${candidate.duplicateOf.date} ${oneLine(candidate.duplicateOf.title || candidate.duplicateOf.repo)}`);
      }
      lines.push('');
    }
  }
  if (entries.length === 0) lines.push('（尚无候选）');
  return lines.join('\n');
}

export function writeReport(date, report, version = 0) {
  writeTextFile(reportPath(date, version), report);
}

export function listReportVersions(date) {
  return versionsInDirectory(REPORTS_DIR, date, 'md');
}

export function nextReportVersion(date) {
  const versions = listReportVersions(date);
  return versions.length ? Math.max(...versions) + 1 : 0;
}

function pruneDirectory(dir, cutoff) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return 0;
  }
  let removed = 0;
  const root = path.resolve(dir);
  for (const name of names) {
    const match = name.match(/^(\d{4}-\d{2}-\d{2})(?:-\d+)?\.(json|md)$/);
    if (!match) continue;
    if (match[1] > cutoff) continue;
    const file = path.resolve(root, name);
    if (!file.startsWith(`${root}${path.sep}`)) continue;
    try {
      fs.rmSync(file, { force: true });
      removed += 1;
    } catch {
      /* one unreadable file must not stop the others */
    }
  }
  return removed;
}

export function cleanupOldRecords(reportDate, retentionDays) {
  const cutoff = addDateDays(reportDate, -Math.max(1, Number(retentionDays) || 10));
  return [ARCHIVE_DIR, RAW_DIR, REPORTS_DIR, RUNS_DIR].reduce(
    (sum, dir) => sum + pruneDirectory(dir, cutoff),
    0,
  );
}
