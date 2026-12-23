import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { DSH_HOME, DSH_PROFILE, PROFILE_FILE } from './paths.js';

const INSTRUCTION_CANDIDATES = ['AGENTS.md', 'CLAUDE.md', 'AGENTS.local.md', 'CLAUDE.local.md'];

function service(ctx, name) {
  return (typeof ctx?.get === 'function' ? ctx.get(name) : undefined) ?? ctx?.[name];
}

function profileContextOf(ctx) {
  return ctx?.profileContext ?? (typeof ctx?.get === 'function' ? ctx.get('profileContext') : undefined);
}

function packageJson(ctx, name) {
  const anchors = [];
  const pc = profileContextOf(ctx);
  if (pc?.installAnchor) anchors.push(pc.installAnchor);
  if (process.argv[1]) anchors.push(process.argv[1]);
  for (const anchor of anchors) {
    try {
      const require = createRequire(anchor);
      return require.resolve(`${name}/package.json`);
    } catch {
      /* try the next resolution anchor */
    }
  }
  return '';
}

function packageDir(ctx, name) {
  const json = packageJson(ctx, name);
  return json ? path.dirname(json) : '';
}

function fileExists(file) {
  try {
    return Boolean(file) && fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

function findProjectRoot(cwd) {
  let current = path.resolve(cwd);
  while (true) {
    try {
      if (fs.existsSync(path.join(current, '.git'))) return current;
    } catch {
      /* keep walking upward */
    }
    const parent = path.dirname(current);
    if (parent === current) return path.resolve(cwd);
    current = parent;
  }
}

/** Workspace instruction files that DSH's agent-instructions loader reads around a cwd. */
function findInstructionFiles(cwd, ctx) {
  const files = [];
  if (cwd) {
    const root = findProjectRoot(cwd);
    const dirs = [];
    let current = path.resolve(cwd);
    while (true) {
      dirs.unshift(current);
      if (current === root) break;
      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }
    for (const dir of dirs) {
      for (const name of INSTRUCTION_CANDIDATES) {
        const file = path.join(dir, name);
        if (fileExists(file)) files.push(file);
      }
    }
  }
  // DSH also checks user-global instruction files. Include them when present.
  const pc = profileContextOf(ctx);
  const home = pc?.home || DSH_HOME;
  for (const file of [
    path.join(home, 'AGENTS.md'),
    path.join(process.env.AGENTS_HOME || path.join(os.homedir(), '.agents'), 'AGENTS.md'),
  ]) {
    if (fileExists(file) && !files.includes(file)) files.push(file);
  }
  return files;
}

function presetFileFor(ctx, presetId) {
  if (!presetId || path.basename(presetId) !== presetId) return '';
  const dir = packageDir(ctx, '@deepseek-ai/dsh-web-app');
  if (!dir) return '';
  const file = path.join(dir, 'presets', `${presetId}.patch.yml`);
  return fileExists(file) ? file : '';
}

function moduleSource(ctx, moduleName) {
  const dir = packageDir(ctx, moduleName);
  return dir || '';
}

/**
 * Find the concrete sources of the target session's persona.
 *
 * `inherit` means the Agent's own preset persona (normally @deepseek-ai/dsh-persona)
 * plus workspace instructions. We expose the actual preset id, the defining file or
 * profile configuration, and each discovered module instead of only saying "current
 * persona". A custom daily voice is a separate override for evaluations.
 */
export async function describePersona(ctx, agent, profile) {
  const registry = service(ctx, 'agentPresets');
  const pc = profileContextOf(ctx);
  const currentSessionId = agent?.session?.id || '';
  const requestedPreset = agent?.session?.header?.agentPreset || null;
  let presetId = '';
  let available = Boolean(registry);
  let reason = '';

  if (registry) {
    try {
      presetId = (agent?.ctx && typeof registry.composedPreset === 'function'
        ? registry.composedPreset(agent.ctx)
        : '') || requestedPreset || registry.defaultId || '';
    } catch {
      presetId = requestedPreset || registry.defaultId || '';
    }
  } else {
    presetId = requestedPreset || '';
  }

  let presetName = '';
  let presetDescription = '';
  let isDefault = false;
  let rosterEntry = null;
  if (registry) {
    try {
      if (typeof registry.remoteExportList === 'function') {
        const roster = await registry.remoteExportList();
        rosterEntry = (roster?.presets || []).find((item) => item.id === presetId) || null;
      }
    } catch {
      /* fall back to the simpler list/resolve methods */
    }
    if (!rosterEntry && typeof registry.list === 'function') {
      try {
        const list = await registry.list();
        rosterEntry = (Array.isArray(list) ? list : []).find((item) => item.id === presetId) || null;
      } catch {
        /* metadata is optional */
      }
    }
    if (!rosterEntry && typeof registry.resolve === 'function' && presetId) {
      try {
        rosterEntry = await registry.resolve(presetId);
      } catch {
        /* a broken/missing preset is described below */
      }
    }
    if (rosterEntry) {
      presetName = rosterEntry.name || '';
      presetDescription = rosterEntry.description || '';
      isDefault = rosterEntry.isDefault === true || presetId === (registry.defaultId || '');
    } else {
      isDefault = Boolean(presetId && presetId === registry.defaultId);
    }
    if (!presetId) isDefault = false;
  }

  let modules = [];
  if (registry && presetId) {
    try {
      if (typeof registry.compositionInventory === 'function') {
        const inventory = await registry.compositionInventory();
        const entry = (Array.isArray(inventory) ? inventory : []).find((item) => item.id === presetId);
        if (entry && Array.isArray(entry.rows)) {
          modules = entry.rows.map((row) => row.moduleName).filter(Boolean);
        }
      }
    } catch {
      /* try the live revision below */
    }
    if (!modules.length && typeof registry.inspectCompositions === 'function' && agent?.ctx) {
      try {
        const inspected = registry.inspectCompositions(agent.ctx);
        const exact = (Array.isArray(inspected) ? inspected : []).find((item) => item.id === presetId);
        if (exact && Array.isArray(exact.modules)) {
          modules = exact.modules.map((item) => item.moduleName).filter(Boolean);
        }
      } catch {
        /* available=false is reported below */
      }
    }
  }

  const workspaceInstructions = findInstructionFiles(agent?.session?.header?.cwd, ctx);
  const presetFile = presetFileFor(ctx, presetId);
  const personaModules = [...new Set(modules.filter((name) => /persona/i.test(name)))];
  const instructionModule = modules.find((name) => name === '@deepseek-ai/dsh-agent-instructions') || '';
  const profileDir = pc?.dir || path.join(DSH_HOME, 'profiles', DSH_PROFILE);
  const patchPath = pc?.patchPath || path.join(profileDir, 'cordis.patch.yml');
  const mode = profile?.settings?.evaluationVoice?.mode === 'custom' ? 'custom' : 'inherit';
  const customText = mode === 'custom' ? String(profile?.settings?.evaluationVoice?.text || '').trim() : '';

  const sources = [];
  if (presetId) {
    sources.push({
      kind: 'preset',
      label: '当前会话 preset',
      value: presetId,
      name: presetName,
      isDefault,
      path: presetFile || '',
      fallback: presetFile ? '' : patchPath,
    });
  }
  if (personaModules.length) {
    for (const name of personaModules) {
      sources.push({
        kind: 'plugin',
        label: '人设插件',
        value: name,
        path: moduleSource(ctx, name),
      });
    }
  } else if (registry) {
    sources.push({
      kind: 'plugin',
      label: '人设插件',
      value: '未在 preset 中识别到 persona 插件',
      path: '',
    });
  }
  if (workspaceInstructions.length) {
    for (const file of workspaceInstructions) {
      sources.push({ kind: 'instructions', label: '工作区说明', value: path.basename(file), path: file });
    }
  }
  if (instructionModule) {
    sources.push({
      kind: 'plugin',
      label: '说明加载插件',
      value: instructionModule,
      path: moduleSource(ctx, instructionModule),
    });
  }
  if (profileDir) {
    sources.push({
      kind: 'profile',
      label: 'profile 配置',
      value: DSH_PROFILE,
      path: patchPath,
      dir: profileDir,
    });
  }
  if (!available) reason = '当前宿主没有 agentPresets 服务，无法读取当前会话的 preset 组成。';

  const lines = [];
  if (presetId) {
    lines.push(`当前会话 preset：${presetId}${presetName && presetName !== presetId ? `（${presetName}）` : ''}${isDefault ? '（默认）' : ''}`);
    if (!requestedPreset) lines.push('  · 会话没有显式指定 preset，因此使用默认 preset。');
    if (presetFile) lines.push(`  · preset 定义：${presetFile}`);
    else lines.push(`  · 未找到内置 preset 文件；自定义覆盖可能在 profile 或已安装 bundle，profile 配置：${patchPath}`);
  } else if (registry) {
    lines.push('当前会话 preset：无法确定（registry 没有返回 preset ID）');
  } else {
    lines.push('当前会话 preset：无法读取（agentPresets 服务不可用）');
  }
  if (personaModules.length) {
    for (const name of personaModules) {
      const dir = moduleSource(ctx, name);
      lines.push(`人设插件：${name}${dir ? `（${dir}）` : ''}`);
    }
  } else if (registry) {
    lines.push('人设插件：未在 preset 中识别到 persona 插件；请检查该 preset 的组成。');
  }
  for (const file of workspaceInstructions) lines.push(`工作区说明：${file}`);
  if (instructionModule) {
    const dir = moduleSource(ctx, instructionModule);
    lines.push(`说明加载插件：${instructionModule}${dir ? `（${dir}）` : ''}`);
  }
  if (profileDir) lines.push(`profile：${profileDir}${patchPath ? `（${path.basename(patchPath)}）` : ''}`);
  if (!available) lines.push(reason);
  if (!lines.length) lines.push('当前人设来源无法读取。');

  const shortParts = [];
  if (presetId) shortParts.push(`${presetId}${isDefault ? '（默认）' : ''}`);
  if (personaModules.length) shortParts.push(personaModules[0]);
  if (workspaceInstructions.length) shortParts.push(workspaceInstructions[0]);
  if (!shortParts.length) shortParts.push(profileDir || '未知');

  return {
    mode,
    customText,
    custom: {
      path: PROFILE_FILE,
      field: 'settings.evaluationVoice.text',
    },
    inherit: {
      available,
      reason,
      presetId: presetId || null,
      presetName: presetName || null,
      presetDescription: presetDescription || null,
      requestedPreset,
      isDefault,
      defaultPresetId: registry?.defaultId || null,
      presetFile: presetFile || null,
      personaModules,
      instructionModule: instructionModule || null,
      workspaceInstructions,
      profile: { name: DSH_PROFILE, dir: profileDir, patchPath },
      modules,
      sources,
      summary: lines.join('\n'),
      shortSummary: shortParts.join(' · '),
    },
    currentSessionId,
    targetSessionId: profile?.settings?.targetSessionId || '',
    matchesTarget: Boolean(profile?.settings?.targetSessionId && currentSessionId && profile.settings.targetSessionId === currentSessionId),
  };
}
