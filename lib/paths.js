import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROMPTS_DIR = path.join(PACKAGE_ROOT, 'prompts');

function safeSegment(value) {
  const cleaned = String(value ?? '').trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'web';
}

function computePaths({ home, profile } = {}) {
  const dshHome =
    process.env.AI_DAILY_DIGEST_DSH_HOME ||
    home ||
    process.env.DSH_HOME ||
    path.join(os.homedir(), '.dsh');
  const rawProfile =
    process.env.AI_DAILY_DIGEST_PROFILE ||
    profile ||
    process.env.DSH_PROFILE ||
    path.basename(process.env.DSH_PROFILE_DIR || '') ||
    'web';
  const profileName = safeSegment(rawProfile);
  const pluginHome = process.env.AI_DAILY_DIGEST_HOME
    ? path.resolve(process.env.AI_DAILY_DIGEST_HOME)
    : path.join(dshHome, 'ai-daily-digest', profileName);
  return {
    dshHome,
    profileName,
    pluginHome,
    profileFile: path.join(pluginHome, 'profile.json'),
    longTermFile: path.join(pluginHome, 'long-term.json'),
    shortTermFile: path.join(pluginHome, 'short-term.json'),
    stateFile: path.join(pluginHome, 'state.json'),
    watchFile: path.join(pluginHome, 'watch.json'),
    githubStarsFile: path.join(pluginHome, 'github-stars.json'),
    githubTokenFile: path.join(pluginHome, 'github-token'),
    applyProbeFile: path.join(pluginHome, 'apply-probe.json'),
    archiveDir: path.join(pluginHome, 'archives'),
    rawDir: path.join(pluginHome, 'raw'),
    reportsDir: path.join(pluginHome, 'reports'),
    runsDir: path.join(pluginHome, 'runs'),
  };
}

const initial = computePaths();

export let DSH_HOME = initial.dshHome;
export let DSH_PROFILE = initial.profileName;
export let PLUGIN_HOME = initial.pluginHome;
export let PROFILE_FILE = initial.profileFile;
export let LONG_TERM_FILE = initial.longTermFile;
export let SHORT_TERM_FILE = initial.shortTermFile;
export let STATE_FILE = initial.stateFile;
export let APPLY_PROBE_FILE = initial.applyProbeFile;
export let WATCH_FILE = initial.watchFile;
export let GITHUB_STARS_FILE = initial.githubStarsFile;
export let GITHUB_TOKEN_FILE = initial.githubTokenFile;
export let ARCHIVE_DIR = initial.archiveDir;
export let RAW_DIR = initial.rawDir;
export let REPORTS_DIR = initial.reportsDir;
export let RUNS_DIR = initial.runsDir;

/**
 * Point the plugin at the profile whose host is calling apply().
 *
 * The data must be profile-local: sessions, presets and the target conversation
 * all belong to one profile. The running host exposes these facts through
 * `ctx.profileContext` even when no DSH_PROFILE environment variable was set.
 */
export function configureProfilePaths({ home, profile } = {}) {
  const next = computePaths({ home, profile });
  DSH_HOME = next.dshHome;
  DSH_PROFILE = next.profileName;
  PLUGIN_HOME = next.pluginHome;
  PROFILE_FILE = next.profileFile;
  LONG_TERM_FILE = next.longTermFile;
  SHORT_TERM_FILE = next.shortTermFile;
  STATE_FILE = next.stateFile;
  APPLY_PROBE_FILE = next.applyProbeFile;
  WATCH_FILE = next.watchFile;
  GITHUB_STARS_FILE = next.githubStarsFile;
  GITHUB_TOKEN_FILE = next.githubTokenFile;
  ARCHIVE_DIR = next.archiveDir;
  RAW_DIR = next.rawDir;
  REPORTS_DIR = next.reportsDir;
  RUNS_DIR = next.runsDir;
  return next;
}

function versionSuffix(version) {
  const n = Number(version);
  return Number.isInteger(n) && n > 0 ? `-${n}` : '';
}

export function archiveJsonPath(date, version = 0) {
  return path.join(ARCHIVE_DIR, `${date}${versionSuffix(version)}.json`);
}

export function archiveMdPath(date, version = 0) {
  return path.join(ARCHIVE_DIR, `${date}${versionSuffix(version)}.md`);
}

export function rawJsonPath(date, version = 0) {
  return path.join(RAW_DIR, `${date}${versionSuffix(version)}.json`);
}

export function rawMdPath(date, version = 0) {
  return path.join(RAW_DIR, `${date}${versionSuffix(version)}.md`);
}

export function reportPath(date, version = 0) {
  return path.join(REPORTS_DIR, `${date}${versionSuffix(version)}.md`);
}

export function runPath(date, version = 0) {
  return path.join(RUNS_DIR, `${date}${versionSuffix(version)}.json`);
}
