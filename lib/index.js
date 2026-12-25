import z from '@deepseek-ai/schemastery';
import { registerTools } from './tools.js';
import { registerCommands } from './commands.js';
import { startTimer } from './runner.js';
import { registerWebApi } from './web-api.js';
import { writeJsonFile } from './util.js';
import { APPLY_PROBE_FILE, PLUGIN_HOME, configureProfilePaths } from './paths.js';

export const name = 'dsh-ai-daily-digest';
export const inject = ['timer', 'tools'];
export const Config = z.object({
  compactBeforeRun: z.boolean().default(false).volatile(),
});

export function apply(ctx, config) {
  const probe = { at: new Date().toISOString(), phase: 'started' };
  const profileContext =
    ctx.profileContext ??
    (typeof ctx.get === 'function' ? ctx.get('profileContext') : undefined);
  if (profileContext?.name) {
    configureProfilePaths({ home: profileContext.home, profile: profileContext.name });
    probe.profile = profileContext.name;
  }
  try {
    const tools = registerTools(ctx);
    const commands = registerCommands(ctx, config);
    const timer = startTimer(ctx, config);
    const webApi = registerWebApi(ctx);
    probe.phase = 'ready';
    probe.tools = tools.length;
    probe.commands = commands;
    probe.timer = timer;
    probe.webApi = webApi;
    probe.dataDir = PLUGIN_HOME;
  } catch (err) {
    probe.phase = 'failed';
    probe.error = String(err?.stack || err);
    console.error(`[ai-digest] plugin failed to start: ${probe.error}`);
  }
  try {
    writeJsonFile(APPLY_PROBE_FILE, probe);
  } catch {
    /* diagnostics must not prevent activation */
  }
}
