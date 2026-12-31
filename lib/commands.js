import { isConfigured, loadProfile } from './profile.js';
import { runManual, startOnboarding } from './runner.js';
import { loadState } from './state.js';
import { tokenStatus } from './github.js';
import { listInterests } from './preferences.js';
import { localDateString } from './util.js';
import { PLUGIN_HOME } from './paths.js';
import { describePersona } from './persona.js';

const USAGE = [
  '/digest setup   设置 AI 日报（在接收日报的对话里运行）',
  '/digest run     立即生成一次',
  '/digest status  查看当前配置与状态',
].join('\n');

function statusText() {
  const profile = loadProfile();
  const state = loadState();
  const tz = profile.settings.schedule.timeZone;
  const runDate = localDateString(new Date(), tz);
  const interests = listInterests(runDate);
  const token = tokenStatus();
  const s = profile.settings;
  const activeTemp = interests.shortTerm.active.length;
  const expiredTemp = interests.shortTerm.expired.length;
  const last = state.lastFinished
    ? `最近完成：${state.lastFinished.reportDate}（${state.lastFinished.newsCount} 条新闻，${state.lastFinished.reportChars} 字）`
    : '还没有完成过';
  const lastAuto = state.lastAutoTriggerDate
    ? `上次触发：${state.lastAutoTriggerDate}`
    : '上次触发：无';
  const outcomeLabels = { success: '成功', partial: '部分成功', failed: '失败' };
  const outcome = outcomeLabels[state.lastRunOutcome] || '';
  const lastRunLines = [];
  if (outcome) {
    lastRunLines.push(`最近结果：${outcome}`);
    if (state.lastRunOutcome === 'partial') {
      const warnings = Array.isArray(state.lastFinished?.warnings) ? state.lastFinished.warnings : [];
      for (const warning of warnings) lastRunLines.push(`  - ${warning}`);
    } else if (state.lastRunOutcome === 'failed') {
      const failure = state.lastAutoFailure;
      const reason = failure?.message || state.lastAutoRunError;
      if (reason) lastRunLines.push(`失败原因：${reason}`);
      if (failure) {
        const classLabels = {
          config: '配置',
          delivery: '投递',
          compaction: '压缩',
          source: '数据来源',
          timeout: '超时',
          unknown: '未知',
        };
        const retry = failure.retryable ? '会自动重试' : '不会自动重试';
        const type = failure.class && classLabels[failure.class] ? `（${classLabels[failure.class]}类）` : '';
        lastRunLines.push(`自动重试：${retry}${type}`);
      }
    }
  } else if (state.lastAutoRunError) {
    lastRunLines.push(`最近错误：${state.lastAutoRunError}`);
  }
  return [
    'AI 日报',
    `状态：${isConfigured(profile) ? '已配置' : '未配置（先运行 /digest setup）'}`,
    `目标会话：${s.targetSessionId || '（未设置）'}`,
    `每日时间：${s.schedule.enabled ? `${s.schedule.time}（${tz}）` : '已关闭'}`,
    `正文条数：${s.newsMin}–${s.newsMax}；字数 ≤${s.maxChars}；最多补抓 ${s.maxBackfills} 次`,
    `去重 ${s.dedupeDays} 天；留档 ${s.retentionDays} 天；相关性 ${s.relevance}`,
    `倾向：长期 ${interests.longTerm.topics.length} 个领域 / ${interests.longTerm.projects.length} 个项目 / ${interests.longTerm.excludes.length} 个排除；临时 ${activeTemp} 个活跃，${expiredTemp} 个到期待确认`,
    `GitHub token：${token.present ? '已配置' : '未配置（可跳过）'}`,
    lastAuto,
    ...lastRunLines,
    last,
    `数据目录：${PLUGIN_HOME}`,
  ].join('\n');
}

function helpResult() {
  return { kind: 'success', text: `AI 日报：\n${USAGE}` };
}

export function registerCommands(ctx, config) {
  const commands = (typeof ctx.get === 'function' ? ctx.get('commands') : undefined) ?? ctx.commands;
  if (!commands || typeof commands.register !== 'function') return false;
  commands.register({
    name: 'digest',
    description: 'AI 日报：设置、立即生成、查看状态',
    input: { hint: '[setup|run|status]' },
    handler: async (invocation) => {
      const raw = String(invocation?.rawInput ?? '').trim();
      const sub = raw.split(/\s+/)[0].toLowerCase();
      const agent = invocation?.agent;
      if (!sub || sub === 'help' || sub === '帮助') return helpResult();
      if (sub === 'setup' || sub === '配置') {
        if (!agent?.session?.id) return { kind: 'error', text: '无法确定当前会话。' };
        let result;
        try {
          result = await startOnboarding(ctx, agent);
        } catch (err) {
          return { kind: 'error', text: `无法开始配置：${String(err?.message ?? err)}` };
        }
        const lines = [
          '开始 AI 日报设置（目标：当前对话；最终确认后生效）。',
          result?.personaMode === 'custom'
            ? '当前评价口吻：自定义（只影响评价）'
            : '当前评价口吻：继承当前目标会话的人设',
          result?.customText ? `自定义口吻：${result.customText}` : '',
          result?.personaSummary ? `\n当前人设来源：\n${result.personaSummary}` : '',
          '\nAgent 会继续确认环境、倾向、数量、补抓次数和评价口吻；最后确认后才会保存。',
        ];
        return { kind: 'success', text: lines.filter(Boolean).join('\n') };
      }
      if (sub === 'run' || sub === '运行' || sub === '生成') {
        const result = await runManual(ctx, config);
        if (result.ok) {
          return {
            kind: 'success',
            text: `已触发日报（目标会话 ${result.sessionId}），正在生成。`,
          };
        }
        return { kind: 'error', text: `触发失败：${result.message || result.code || '未知错误'}` };
      }
      if (sub === 'status' || sub === '状态') {
        let persona = null;
        try {
          persona = await describePersona(ctx, agent, loadProfile());
        } catch {
          /* status still works if the host has no preset registry */
        }
        let text = statusText();
        if (persona) {
          text += `\n评价口吻：${persona.mode === 'custom' ? '自定义（只影响评价）' : '继承目标会话人设'}`;
          text += `\n当前会话人设来源：${persona.inherit.shortSummary}`;
          if (persona.mode === 'custom') text += `\n自定义口吻保存位置：${persona.custom.path}`;
          if (!persona.matchesTarget && persona.targetSessionId) {
            text += `\n（当前会话不是目标会话；以上人设来源属于当前会话）`;
          }
        }
        return { kind: 'success', text };
      }
      return { kind: 'error', text: `未知子命令：${raw}\n${USAGE}` };
    },
  });
  return true;
}

export const __test__ = { statusText, USAGE };
