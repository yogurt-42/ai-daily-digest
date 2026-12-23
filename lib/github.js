import { GITHUB_TOKEN_FILE } from './paths.js';
import { normalizeRepo, readTextFile, truncateChars } from './util.js';

export class GithubError extends Error {
  constructor(message, { code = 'GITHUB_ERROR', status = 0 } = {}) {
    super(message);
    this.name = 'GithubError';
    this.code = code;
    this.status = status;
  }
}

export function githubTokenInfo() {
  const envName = process.env.GITHUB_TOKEN ? 'GITHUB_TOKEN' : process.env.GH_TOKEN ? 'GH_TOKEN' : '';
  if (envName) return { present: true, source: `env:${envName}`, token: process.env[envName].trim() };
  try {
    const token = readTextFile(GITHUB_TOKEN_FILE, '').trim();
    if (token) return { present: true, source: 'file', token };
  } catch {
    /* fall through */
  }
  return { present: false, source: '', token: '' };
}

async function githubGet(endpoint, { signal } = {}) {
  const auth = githubTokenInfo();
  const headers = {
    accept: 'application/vnd.github+json',
    'user-agent': 'dsh-ai-daily-digest',
    'x-github-api-version': '2022-11-28',
  };
  if (auth.token) headers.authorization = `Bearer ${auth.token}`;
  let response;
  try {
    response = await fetch(`https://api.github.com${endpoint}`, { headers, signal });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new GithubError(`GitHub 请求失败：${err?.message ?? err}`, { code: 'GITHUB_NETWORK' });
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    const message = data?.message || `HTTP ${response.status}`;
    const rate = response.status === 403 || response.status === 429;
    if (rate && (remaining === '0' || /rate limit/i.test(message))) {
      throw new GithubError('GitHub API 限额已用尽，稍后重试或配置 token。', {
        code: 'GITHUB_RATE_LIMITED',
        status: response.status,
      });
    }
    if (response.status === 401) {
      throw new GithubError('GitHub 凭据无效。', { code: 'GITHUB_AUTH', status: response.status });
    }
    throw new GithubError(message, { code: `GITHUB_HTTP_${response.status}`, status: response.status });
  }
  return { data, headers: response.headers };
}

function rateInfo(headers) {
  const remaining = headers?.get?.('x-ratelimit-remaining');
  const reset = headers?.get?.('x-ratelimit-reset');
  if (!remaining) return undefined;
  return {
    remaining: Number(remaining),
    ...(reset ? { resetAt: new Date(Number(reset) * 1000).toISOString() } : {}),
  };
}

export async function searchRepositories(query, { perPage = 5, signal } = {}) {
  const limit = Math.min(10, Math.max(1, Number(perPage) || 5));
  const { data, headers } = await githubGet(
    `/search/repositories?q=${encodeURIComponent(String(query))}&per_page=${limit}`,
    { signal },
  );
  const items = Array.isArray(data?.items) ? data.items : [];
  return {
    items,
    totalCount: Number(data?.total_count ?? items.length),
    rate: rateInfo(headers),
  };
}

export function normalizeRepoItem(item, previous = {}, runDate = '') {
  const repo = String(item?.full_name ?? '').trim();
  if (!repo) return null;
  const stars = Number.isFinite(Number(item?.stargazers_count)) ? Number(item.stargazers_count) : null;
  const previousStars = Number(previous?.[repo]?.stars);
  const previousDate = previous?.[repo]?.date;
  let starsSinceLast = null;
  if (stars !== null && Number.isFinite(previousStars) && previousDate && previousDate < runDate) {
    starsSinceLast = stars - previousStars;
  }
  return {
    kind: 'project',
    repo,
    title: repo,
    url: item?.html_url || `https://github.com/${repo}`,
    description: String(item?.description ?? '').trim(),
    source: 'github',
    stars,
    starsSinceLast,
    starsLastSeen: previousDate || null,
    topics: Array.isArray(item?.topics) ? item.topics.slice(0, 8) : [],
    language: item?.language || '',
    pushedAt: item?.pushed_at || '',
    createdAt: item?.created_at || '',
  };
}

export async function fetchLatestRelease(repo, { signal } = {}) {
  try {
    const { data } = await githubGet(`/repos/${repo}/releases/latest`, { signal });
    if (!data) return null;
    return {
      tag: String(data.tag_name || ''),
      name: String(data.name || data.tag_name || ''),
      url: String(data.html_url || ''),
      publishedAt: data.published_at || '',
    };
  } catch (err) {
    if (err instanceof GithubError && err.status === 404) return null;
    throw err;
  }
}

export async function fetchLatestCommit(repo, { signal } = {}) {
  try {
    const { data } = await githubGet(`/repos/${repo}/commits?per_page=1`, { signal });
    const latest = Array.isArray(data) ? data[0] : null;
    if (!latest) return null;
    return {
      sha: String(latest.sha || ''),
      message: truncateChars(String(latest.commit?.message || '').split('\n')[0], 160),
      url: String(latest.html_url || ''),
      date: latest.commit?.author?.date || latest.commit?.committer?.date || '',
    };
  } catch (err) {
    if (err instanceof GithubError && err.status === 409) return null;
    throw err;
  }
}

/**
 * Compare a watched repo with its stored baseline. A baseline is written after
 * the first successful check; updates mean a new release tag or a new commit on
 * the default branch.
 */
export async function checkProject(repoInput, baseline, { signal, runDate = '' } = {}) {
  const repo = normalizeRepo(repoInput);
  if (!repo) return { repo: String(repoInput || ''), status: 'error', message: '不是合法的 GitHub 项目' };
  try {
    const [release, commit] = await Promise.all([
      fetchLatestRelease(repo, { signal }),
      fetchLatestCommit(repo, { signal }),
    ]);
    const firstCheck = !baseline || !baseline.checkedOn;
    const releaseUpdated = Boolean(
      !firstCheck && release && release.tag !== String(baseline.release?.tag || ''),
    );
    const commitUpdated = Boolean(
      !firstCheck && commit && commit.sha !== String(baseline.commit?.sha || ''),
    );
    const newBaseline = {
      checkedOn: runDate || new Date().toISOString().slice(0, 10),
      checkedAt: new Date().toISOString(),
      release: release || null,
      commit: commit || null,
    };
    if (firstCheck) {
      return {
        repo,
        status: 'baseline',
        url: `https://github.com/${repo}`,
        updateType: '',
        newBaseline,
      };
    }
    if (!releaseUpdated && !commitUpdated) {
      return {
        repo,
        status: 'quiet',
        url: `https://github.com/${repo}`,
        updateType: '',
        newBaseline,
      };
    }
    return {
      repo,
      status: 'updated',
      url: `https://github.com/${repo}`,
      updateType:
        releaseUpdated && commitUpdated ? 'release+commit' : releaseUpdated ? 'release' : 'commit',
      release: release || null,
      commit: commit || null,
      newBaseline,
    };
  } catch (err) {
    return {
      repo,
      status: 'error',
      url: `https://github.com/${repo}`,
      code: err?.code || 'GITHUB_ERROR',
      message: String(err?.message || err),
    };
  }
}

export function tokenStatus() {
  const info = githubTokenInfo();
  return info.present ? { present: true, source: info.source } : { present: false, source: '' };
}
