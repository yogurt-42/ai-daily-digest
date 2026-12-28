import { findDuplicate } from './archive.js';
import { normalizeRepoItem, searchRepositories } from './github.js';
import { canonicalUrl, sha1, urlHost } from './util.js';

function findWebService(ctx) {
  return (typeof ctx?.get === 'function' ? ctx.get('web') : undefined) ?? ctx?.web;
}

export function describeWebSearch(ctx) {
  const web = findWebService(ctx);
  const rawProvider =
    web?.provider?.name ||
    web?.providerName ||
    (typeof web?.provider === 'string' ? web.provider : '') ||
    web?.name ||
    web?.id ||
    '';
  return {
    available: Boolean(web && typeof web.search === 'function'),
    provider: String(rawProvider || '').trim() || '宿主 web 搜索',
  };
}

function webService(ctx) {
  const web = findWebService(ctx);
  if (!web || typeof web.search !== 'function') {
    throw new Error('Host 的 web 搜索服务不可用，无法搜索新闻。');
  }
  return web;
}

function cleanText(value, max = 500) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizeNewsSource(source, query) {
  const url = String(source?.url ?? '').trim();
  if (!url) return null;
  const title = cleanText(source?.title, 240) || urlHost(url) || url;
  return {
    kind: 'news',
    id: `news_${sha1(canonicalUrl(url)).slice(0, 12)}`,
    title,
    url,
    source: urlHost(url) || cleanText(source?.source, 120),
    snippet: cleanText(source?.snippet, 600),
    publishedAt: cleanText(source?.publishedAt, 80),
    query: cleanText(query, 200),
  };
}

export async function searchNews(ctx, { queries, perQuery = 5, signal, archives = [] }) {
  let web;
  try {
    web = webService(ctx);
  } catch (err) {
    return { candidates: [], errors: [{ query: '', message: String(err?.message || err) }], provider: 'web' };
  }
  const candidates = [];
  const errors = [];
  const seen = new Set();
  for (const query of queries) {
    try {
      const result = await web.search({ query, maxResults: perQuery }, signal);
      const fetchedAt = new Date().toISOString();
      const sources = Array.isArray(result?.sources) ? result.sources : [];
      for (const source of sources) {
        const item = normalizeNewsSource(source, query);
        if (!item) continue;
        const key = canonicalUrl(item.url) || item.id;
        if (seen.has(key)) continue;
        seen.add(key);
        const duplicate = findDuplicate({ kind: 'news', title: item.title, url: item.url }, archives);
        candidates.push({ ...item, fetchedAt, ...(duplicate ? { duplicateOf: duplicate } : {}) });
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      errors.push({ query, message: String(err?.message || err) });
    }
  }
  return { candidates, errors, provider: 'web' };
}

export async function searchGithub({ queries, perQuery = 5, signal, archives = [], stars = {}, runDate = '' }) {
  const candidates = [];
  const errors = [];
  const seen = new Set();
  let rate;
  for (const query of queries) {
    try {
      const result = await searchRepositories(query, { perPage: perQuery, signal });
      const fetchedAt = new Date().toISOString();
      rate = result.rate || rate;
      for (const source of result.items) {
        const item = normalizeRepoItem(source, stars, runDate);
        if (!item) continue;
        const key = String(item.repo).toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const duplicate = findDuplicate({ kind: 'project', repo: item.repo }, archives);
        candidates.push({ ...item, fetchedAt, ...(duplicate ? { duplicateOf: duplicate } : {}) });
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      errors.push({ query, message: String(err?.message || err), code: err?.code || '' });
    }
  }
  return { candidates, errors, provider: 'github', rate };
}
