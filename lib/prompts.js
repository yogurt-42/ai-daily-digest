import path from 'node:path';
import { PROMPTS_DIR } from './paths.js';
import { readTextFile } from './util.js';

function readPrompt(name, fallback = '') {
  return readTextFile(path.join(PROMPTS_DIR, name), fallback);
}

export function fillTemplate(template, values = {}) {
  return String(template).replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_match, key) =>
    values[key] === undefined ? `{{${key}}}` : String(values[key]),
  );
}

export function buildOnboardingPrompt({ sessionId = '', personaSummary = '' } = {}) {
  return fillTemplate(
    readPrompt(
      'onboarding.md',
      '用户要设置 AI 日报。请先调用 ai_digest_status，展示当前人设来源，询问用户背景、长期/不看的领域、关注项目、正文条数范围、最大字数、最多补抓次数、去重/留档天数、相关性档位、是否包含 GitHub、发送时间、时区和评价口吻；最后确认后调用 ai_digest_configure 并传 complete: true。不要生成日报。',
    ),
    { sessionId, personaSummary },
  );
}

export function evaluationVoiceGuidance(profile) {
  const voice = profile?.settings?.evaluationVoice;
  if (voice?.mode === 'custom') {
    return [
      '评价部分使用下面这个自定义评价口吻。它只影响评价，不改事实，也不代表整段对话的 Agent 人设已被替换：',
      String(voice.text || '').trim(),
      '用你自己的判断写，不要提到“这是自定义口吻”或“人设”。',
    ].join('\n');
  }
  return [
    '评价部分使用你当前会话的 Agent 人设。不要另起人设，也不要在日报里解释人设来源。',
    '用你平时会说的话来写判断，别写成新闻播报或通稿：不要使用“值得关注”“总体来看”“综合来看”等套话。',
  ].join('\n');
}

export function buildRunGuide(values = {}) {
  return fillTemplate(
    readPrompt(
      'run-guide.md',
      '请用 ai_digest_search 收集候选并根据上下文筛选；每条先用一句事实，再紧接评价，项目追踪放最后，最后调用 ai_digest_finish 提交 report、news 和 projects。',
    ),
    values,
  );
}

export function buildWakeMessage({ runDate = '', trigger = 'auto' } = {}) {
  const label = trigger === 'manual' ? '手动触发' : '定时触发';
  return [
    `【AI 日报】${runDate ? `${runDate} 的` : '今天的'}日报任务（${label}）。`,
    '请先调用 ai_digest_begin 获取今天的配置、偏好和写作指南，然后按指南完成日报，最后调用 ai_digest_finish 收尾。',
    '不要直接把这条提醒当作日报内容。',
  ].join('\n');
}
