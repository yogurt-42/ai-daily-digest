import { randomUUID } from 'node:crypto';
import { buildOnboardingPrompt, buildWakeMessage } from './prompts.js';
import { isConfigured, loadProfile } from './profile.js';
import { describePersona } from './persona.js';
import { loadState, saveState } from './state.js';
import { localDateString, localTimeString } from './util.js';
import { compactionEnabled } from './plugin-config.js';

const TICK_MS = 60_000;
const MAX_AUTO_ATTEMPTS = 3;
const RETRY_COOLDOWN_MS = 15 * 60_000;
const SOURCE_KIND = 'ai-digest';

let createUserMessagePromise = null;

function logger(ctx) {
  return (level, message) => {
    try {
      const write = typeof ctx.logger === 'function' ? ctx.logger(level) : null;
      if (typeof write === 'function') write(`[ai-digest] ${message}`);
      else if (level === 'error') console.error(`[ai-digest] ${message}`);
    } catch {
      /* logging must never break a run */
    }
  };
}

async function resolveCreateUserMessage() {
  if (createUserMessagePromise) return createUserMessagePromise;
  createUserMessagePromise = (async () => {
    try {
      const mod = await import('@deepseek-ai/dsh-llm');
      if (typeof mod?.createUserMessage === 'function') return mod.createUserMessage;
    } catch {
      /* fall through to local shape for older hosts */
    }
    return null;
  })();
  return createUserMessagePromise;
}

export async function buildAgentMessage(text, sourceKind = SOURCE_KIND) {
  const createUserMessage = await resolveCreateUserMessage();
  const content = [{ type: 'text', text: String(text) }];
  if (createUserMessage) return createUserMessage({ content, source: { kind: sourceKind } });
  return { role: 'user', id: randomUUID(), content, source: { kind: sourceKind } };
}

export async function sendAgentMessage(agent, text, sourceKind = SOURCE_KIND) {
  if (!agent || typeof agent.followup !== 'function') {
    throw new Error('目标会话没有可用的 Agent');
  }
  await agent.followup(await buildAgentMessage(text, sourceKind));
}

function service(ctx, name) {
  if (!ctx) return undefined;
  if (typeof ctx.get === 'function') {
    try {
      return ctx.get(name);
    } catch {
      return undefined;
    }
  }
  return ctx[name];
}

function isArchivedSession(ctx, sessionId) {
  const registry = service(ctx, 'workspaceRegistry');
  if (!registry || !sessionId) return false;
  try {
    const ids = registry.archivedSessionIds;
    if (!ids) return false;
    if (Array.isArray(ids)) return ids.includes(sessionId);
    if (typeof ids.has === 'function') return ids.has(sessionId);
    if (typeof ids[Symbol.iterator] === 'function') return [...ids].includes(sessionId);
  } catch {
    /* unknown archive state should not block delivery */
  }
  return false;
}

async function resolveTargetAgent(ctx, sessionId) {
  const agents = service(ctx, 'agents');
  const live = agents && typeof agents.get === 'function' ? agents.get(sessionId) : null;
  if (live && typeof live.followup === 'function') return live;

  const controller = service(ctx, 'sessionController');
  if (controller && typeof controller.resolveAgent === 'function') {
    try {
      const result = await controller.resolveAgent(sessionId);
      if (result?.agent && typeof result.agent.followup === 'function') return result.agent;
    } catch {
      /* try the next resolution path */
    }
  }
  if (agents && typeof agents.resume === 'function') {
    try {
      const handle = await agents.resume({ resumeSessionId: sessionId });
      const agent = handle?.agent ?? handle;
      if (agent && typeof agent.followup === 'function') return agent;
    } catch {
      /* no live Agent */
    }
  }
  return null;
}

function contextDates(profile, now = new Date()) {
  const tz = profile.settings.schedule.timeZone;
  return {
    runDate: localDateString(now, tz),
    localTime: localTimeString(now, tz),
    timeZone: tz,
  };
}

function compactionService(ctx, agent) {
  // The compaction backend lives inside the agent's isolated preset group;
  // agent.ctx (and the host context) usually cannot see it directly.
  const presets = service(ctx, 'agentPresets');
  if (presets && typeof presets.serviceFor === 'function') {
    try {
      const compaction = presets.serviceFor(agent, 'compaction');
      if (compaction && typeof compaction.compactNow === 'function') return compaction;
    } catch {
      /* try the agent-scoped fallback */
    }
  }

  const agentCtx = agent?.ctx;
  if (agentCtx && typeof agentCtx.get === 'function') {
    try {
      const compaction = agentCtx.get('compaction');
      if (compaction && typeof compaction.compactNow === 'function') return compaction;
    } catch {
      /* no accessible compaction service */
    }
  }
  return null;
}

async function compactBeforeRun(ctx, agent, log) {
  const compaction = compactionService(ctx, agent);
  if (!compaction) {
    log('warn', '触发前压缩不可用，跳过压缩');
    return { ok: true, skipped: true };
  }
  try {
    const result = await compaction.compactNow(agent, new AbortController().signal);
    if (result === null) {
      log('info', '触发前没有可压缩的历史');
      return { ok: true, compacted: false };
    }
    const items = Array.isArray(result.shadowedSeqs) ? result.shadowedSeqs.length : 0;
    const tokens = Number.isFinite(Number(result.shadowedTokenCount))
      ? Number(result.shadowedTokenCount)
      : 0;
    log('info', `触发前已压缩 ${items} 条历史，约 ${tokens} tokens`);
    return { ok: true, compacted: true, items, tokens };
  } catch (err) {
    const message = String(err?.message ?? err);
    log('warn', `触发前压缩失败：${message}`);
    return { ok: false, code: 'COMPACTION_FAILED', message };
  }
}

async function wakeTarget(ctx, { trigger = 'auto', runDate, config } = {}) {
  const profile = loadProfile();
  if (!isConfigured(profile)) {
    return { ok: false, code: 'NOT_CONFIGURED', message: '日报尚未配置，先运行 /digest setup。' };
  }
  const sessionId = profile.settings.targetSessionId;
  if (isArchivedSession(ctx, sessionId)) {
    return { ok: false, code: 'TARGET_ARCHIVED', message: '目标会话已归档，无法接收日报。' };
  }
  const log = logger(ctx);
  const shouldCompact = compactionEnabled(config);
  let agent = null;
  try {
    agent = await resolveTargetAgent(ctx, sessionId);
  } catch (err) {
    log('warn', `恢复目标会话失败：${err?.message ?? err}`);
  }
  if (agent) {
    if (shouldCompact) {
      const compaction = await compactBeforeRun(ctx, agent, log);
      if (!compaction.ok) {
        return {
          ok: false,
          code: compaction.code,
          message: compaction.message,
          sessionId,
        };
      }
    }
  } else if (shouldCompact) {
    log('warn', '目标 Agent 不可用，跳过触发前压缩');
  }
  const text = buildWakeMessage({ runDate: runDate || contextDates(profile).runDate, trigger });
  try {
    if (agent) {
      await sendAgentMessage(agent, text);
      return { ok: true, code: 'WOKEN', sessionId, via: 'followup' };
    }
    const controller = service(ctx, 'sessionController');
    if (controller && typeof controller.prompt === 'function') {
      await controller.prompt({
        sessionId,
        content: [{ type: 'text', text }],
        requestId: randomUUID(),
      });
      return { ok: true, code: 'WOKEN', sessionId, via: 'prompt' };
    }
  } catch (err) {
    return { ok: false, code: 'WAKE_FAILED', message: String(err?.message ?? err), sessionId };
  }
  return {
    ok: false,
    code: 'NO_SESSION',
    message: '目标会话无法唤醒（找不到可用的 Agent 或 prompt 接口）。',
    sessionId,
  };
}

function classifyAutoFailure(result) {
  const code = String(result?.code || 'UNKNOWN');
  if (code === 'NOT_CONFIGURED' || code === 'TARGET_ARCHIVED' || code === 'WRONG_SESSION') {
    return { code, class: 'config', retryable: false };
  }
  if (code === 'COMPACTION_FAILED') return { code, class: 'compaction', retryable: true };
  if (code === 'WAKE_FAILED' || code === 'NO_SESSION') {
    return { code, class: 'delivery', retryable: true };
  }
  return { code, class: 'unknown', retryable: true };
}

function recordAutoFailure(state, result, runDate) {
  const failure = classifyAutoFailure(result);
  const message = String(result?.message || result?.code || '未知错误');
  state.lastAutoRunError = message;
  state.lastAutoFailure = {
    ...failure,
    message,
    at: new Date().toISOString(),
    runDate,
  };
  state.lastRunOutcome = 'failed';
  if (!failure.retryable) state.autoAttempts = MAX_AUTO_ATTEMPTS;
}

/** Called by the scheduler. Handles retry throttling and suppresses duplicate runs per day. */
export function autoTick(ctx, config) {
  const log = logger(ctx);
  const profile = loadProfile();
  if (!isConfigured(profile)) return;
  const schedule = profile.settings.schedule;
  if (!schedule.enabled) return;
  const state = loadState();
  const now = new Date();
  const { runDate, localTime } = contextDates(profile, now);
  if (localTime < schedule.time) return;
  if (state.lastAutoRunDate === runDate) return;
  if (state.lastAutoTriggerDate === runDate) {
    const triggeredAt = Date.parse(state.lastAutoTriggerAt || '');
    if (!Number.isFinite(triggeredAt) || now.getTime() - triggeredAt < 60 * 60_000) return;
    state.lastAutoTriggerDate = null;
    state.lastAutoTriggerAt = null;
    if (state.activeRun && state.activeRun.finished !== true) state.activeRun = null;
    state.lastRunOutcome = 'failed';
    state.lastAutoRunError = '日报触发后 60 分钟未提交，已清理并允许重新触发。';
    state.lastAutoFailure = {
      code: 'RUN_TIMEOUT',
      class: 'timeout',
      retryable: true,
      message: state.lastAutoRunError,
      at: now.toISOString(),
      runDate,
    };
    saveState(state);
    log('warn', state.lastAutoRunError);
  }

  if (state.lastAutoAttemptDate === runDate) {
    if (state.autoAttempts >= MAX_AUTO_ATTEMPTS) return;
    if (state.lastAutoAttemptAt) {
      const last = Date.parse(state.lastAutoAttemptAt);
      if (Number.isFinite(last) && Date.now() - last < RETRY_COOLDOWN_MS) return;
    }
  } else {
    state.lastAutoAttemptDate = runDate;
    state.autoAttempts = 0;
  }

  state.lastAutoAttemptDate = runDate;
  state.lastAutoAttemptAt = now.toISOString();
  state.autoAttempts = Number(state.autoAttempts || 0) + 1;
  saveState(state);

  void wakeTarget(ctx, { trigger: 'auto', runDate, config })
    .then((result) => {
      const next = loadState();
      if (result.ok) {
        next.lastAutoTriggerDate = runDate;
        next.lastAutoTriggerAt = new Date().toISOString();
        next.lastAutoRunError = null;
        next.lastAutoFailure = null;
      } else {
        recordAutoFailure(next, result, runDate);
      }
      saveState(next);
    })
    .catch((err) => {
      const next = loadState();
      recordAutoFailure(next, { code: 'UNKNOWN', message: String(err?.message ?? err) }, runDate);
      saveState(next);
      log('error', `自动日报失败：${next.lastAutoRunError}`);
    });
}

export function startTimer(ctx, config) {
  if (typeof ctx.interval !== 'function' || typeof ctx.effect !== 'function') return false;
  ctx.effect(() => ctx.interval(() => {
    try {
      autoTick(ctx, config);
    } catch (err) {
      logger(ctx)('error', `timer tick failed: ${err?.message ?? err}`);
    }
  }, TICK_MS));
  return true;
}

/** Manual /digest run: always allowed; a successful manual run suppresses today's auto run. */
export async function runManual(ctx, config) {
  const profile = loadProfile();
  if (!isConfigured(profile)) {
    return { ok: false, code: 'NOT_CONFIGURED', message: '日报尚未配置，先运行 /digest setup。' };
  }
  const { runDate } = contextDates(profile);
  const before = loadState();
  // A finished run for today must be cleared so the target agent can start a fresh round.
  if (before.activeRun?.runDate === runDate && before.activeRun?.finished === true) {
    before.activeRun = null;
    saveState(before);
  }
  const result = await wakeTarget(ctx, { trigger: 'manual', runDate, config });
  const state = loadState();
  state.lastManualRunAt = new Date().toISOString();
  if (result.ok) {
    state.lastAutoTriggerDate = runDate;
    state.lastAutoTriggerAt = new Date().toISOString();
    state.lastAutoRunError = null;
  } else {
    state.lastAutoRunError = result.message || result.code || '手动触发失败';
  }
  saveState(state);
  return result;
}

/** Mark today as already handled after the first setup happens after today's scheduled time. */
export function markAutoHandled(ctx) {
  const profile = loadProfile();
  if (!isConfigured(profile)) return false;
  const now = new Date();
  const { runDate, localTime } = contextDates(profile, now);
  if (localTime < profile.settings.schedule.time) return false;
  const state = loadState();
  if (state.lastAutoRunDate === runDate || state.lastAutoTriggerDate === runDate) return false;
  state.lastAutoTriggerDate = runDate;
  state.lastAutoTriggerAt = now.toISOString();
  state.lastAutoRunError = null;
  state.autoAttempts = 0;
  saveState(state);
  return true;
}

/** Start the interactive onboarding by putting a user-role task into the current agent. */
export async function startOnboarding(ctx, agent) {
  let personaSummary = '';
  let personaMode = 'inherit';
  let customText = '';
  try {
    const persona = await describePersona(ctx, agent, loadProfile());
    personaSummary = persona.summary;
    personaMode = persona.mode;
    customText = persona.customText;
  } catch {
    /* the onboarding agent will retry ai_digest_status */
  }
  await sendAgentMessage(
    agent,
    buildOnboardingPrompt({ sessionId: agent?.session?.id || '', personaSummary }),
  );
  return { personaSummary, personaMode, customText };
}

export { wakeTarget };
