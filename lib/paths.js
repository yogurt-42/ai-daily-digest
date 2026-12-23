import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROMPTS_DIR = path.join(PACKAGE_ROOT, 'prompts');

export const DSH_HOME = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');

function safeSegment(value) {
  const cleaned = String(value ?? '').trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'default';
}

/** Data is per profile: sessions, presets and the target conversation are profile-local. */
const rawProfile = process.env.DSH_PROFILE || path.basename(process.env.DSH_PROFILE_DIR || '') || 'default';
export const DSH_PROFILE = safeSegment(rawProfile);

export const PLUGIN_HOME = process.env.AI_DAILY_DIGEST_HOME
  ? path.resolve(process.env.AI_DAILY_DIGEST_HOME)
  : path.join(DSH_HOME, 'ai-daily-digest', DSH_PROFILE);

export const PROFILE_FILE = path.join(PLUGIN_HOME, 'profile.json');
export const LONG_TERM_FILE = path.join(PLUGIN_HOME, 'long-term.json');
export const SHORT_TERM_FILE = path.join(PLUGIN_HOME, 'short-term.json');
export const STATE_FILE = path.join(PLUGIN_HOME, 'state.json');
export const APPLY_PROBE_FILE = path.join(PLUGIN_HOME, 'apply-probe.json');
export const WATCH_FILE = path.join(PLUGIN_HOME, 'watch.json');
export const GITHUB_STARS_FILE = path.join(PLUGIN_HOME, 'github-stars.json');
export const GITHUB_TOKEN_FILE = path.join(PLUGIN_HOME, 'github-token');

export const ARCHIVE_DIR = path.join(PLUGIN_HOME, 'archives');
export const RAW_DIR = path.join(PLUGIN_HOME, 'raw');
export const REPORTS_DIR = path.join(PLUGIN_HOME, 'reports');
export const RUNS_DIR = path.join(PLUGIN_HOME, 'runs');

export function archiveJsonPath(date) {
  return path.join(ARCHIVE_DIR, `${date}.json`);
}

export function archiveMdPath(date) {
  return path.join(ARCHIVE_DIR, `${date}.md`);
}

export function rawJsonPath(date) {
  return path.join(RAW_DIR, `${date}.json`);
}

export function rawMdPath(date) {
  return path.join(RAW_DIR, `${date}.md`);
}

export function reportPath(date) {
  return path.join(REPORTS_DIR, `${date}.md`);
}

export function runPath(date) {
  return path.join(RUNS_DIR, `${date}.json`);
}
