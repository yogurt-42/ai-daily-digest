#!/usr/bin/env node
/**
 * Store a GitHub token for the digest plugin without echoing it.
 *
 * Usage:
 *   node scripts/set-github-token.mjs [--profile web]
 *   printf '%s\n' "$GITHUB_TOKEN" | node scripts/set-github-token.mjs
 *
 * The token is written to $DSH_HOME/ai-daily-digest/<profile>/github-token
 * with mode 600. It is never printed. Prefer a fine-grained, read-only token;
 * the plugin only reads public repository metadata.
 */
import fs from 'node:fs';

function argValue(args, flag) {
  const index = args.indexOf(flag);
  if (index >= 0 && args[index + 1]) return args[index + 1];
  return '';
}

const args = process.argv.slice(2);
const profileArg = argValue(args, '--profile') || argValue(args, '-p');
if (profileArg) process.env.DSH_PROFILE = profileArg;
else if (!process.env.DSH_PROFILE) process.env.DSH_PROFILE = 'web';

const { GITHUB_TOKEN_FILE } = await import('../lib/paths.js');
const { writeTextFile } = await import('../lib/util.js');

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data.trim()));
    process.stdin.on('error', reject);
  });
}

function readHidden(promptText) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    let value = '';
    if (!stdin.isTTY) {
      readStdin().then(resolve, reject);
      return;
    }
    const cleanup = () => {
      stdin.removeListener('data', onData);
      try {
        stdin.setRawMode(false);
      } catch {
        /* not a raw-capable terminal */
      }
      stdin.pause();
    };
    const onData = (chunk) => {
      for (const ch of String(chunk)) {
        if (ch === '\n' || ch === '\r') {
          cleanup();
          stdout.write('\n');
          resolve(value.trim());
          return;
        }
        if (ch === '\u0003') {
          cleanup();
          stdout.write('\n');
          reject(new Error('cancelled'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value) {
            value = value.slice(0, -1);
            stdout.write('\b \b');
          }
          continue;
        }
        value += ch;
        stdout.write('*');
      }
    };
    stdout.write(promptText);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

try {
  const token = (await readHidden('GitHub token (input hidden, empty to cancel): ')).trim();
  if (!token) {
    console.error('No token entered; nothing changed.');
    process.exit(1);
  }
  writeTextFile(GITHUB_TOKEN_FILE, `${token}\n`, { mode: 0o600 });
  try {
    fs.chmodSync(GITHUB_TOKEN_FILE, 0o600);
  } catch {
    /* writeTextFile already set the mode */
  }
  console.error(`Saved GitHub token to ${GITHUB_TOKEN_FILE} (mode 600).`);
  console.error('The plugin reads this file on its next run; no restart is needed.');
} catch (err) {
  console.error(`Failed to save token: ${err?.message ?? err}`);
  process.exit(1);
}
