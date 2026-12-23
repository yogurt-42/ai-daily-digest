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

export function buildOnboardingPrompt() {
  return readPrompt(
    'onboarding.md',
    '用户要设置 AI 日报。请先调用 ai_digest_status，询问用户背景、长期倾向、正文条数范围、最大字数、最多补抓次数、去重/留档天数、相关性档位、是否包含 GitHub、发送时间和时区；然后调用 ai_digest_configure 保存。不要生成日报。',
  );
}

export function buildRunGuide(values = {}) {
  return fillTemplate(
    readPrompt(
      'run-guide.md',
      '请用 ai_digest_search 收集候选并根据上下文筛选；事实和 AI 评价分开逐条写，最后调用 ai_digest_finish 提交 report、news 和 projects。',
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
