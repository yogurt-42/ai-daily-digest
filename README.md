# AI 日报 · dsh-ai-daily-digest

一个给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（`dsh`）使用的每日摘要插件。

它按你的**长期倾向**和**临时倾向**去搜索新闻与 GitHub 项目，先保存候选，再去重、评估相关性、在有限次数内补抓，最后写成一份「**每条事实紧跟一句评价**」的日报，并投递到你指定的对话。事实部分保持中性；评价默认沿用目标对话里 Agent 当前的人设（包括 preset、persona 插件和工作区说明），也可以在首次设置时选一个只用于评价的自定义口吻。

> 当前是 Step 1：日报以文字形式进入对话。独立的浏览分页在后续步骤中实现。

默认值：每天 08:30（主机时区）、正文 4–6 条、全文 ≤1100 字、最多补抓 2 次、去重 3 天、留档 10 天、相关性 `related`、包含 GitHub 项目、临时倾向 3 天、日报末尾询问兴趣。

## 功能

- **冷启动向导**：首次 `/digest setup` 会读取 DSH 环境、当前人设来源和默认值，确认倾向、正文数量、补抓次数、定时和口吻；只有最后确认才保存并启用，启用时才会把当前对话设为目标。
- **结构化偏好**：长期关注领域（带权重）、不看领域、长期项目；临时关注项目/领域（默认 3 天）。
- **先记录，再筛选**：每次搜索的候选都写入当天的 `raw/*.md` 和 JSON，便于复盘为什么某条被选或没被选。
- **去重与补抓**：默认与过去 3 天的日报去重；补抓有上限，第一次搜索每个来源免费。
- **事实与评价相邻**：每条先写可核验的事实，再紧跟一条评价；事实句不使用人设，评价默认继承当前 Agent 的人设，也可在设置里明确选择日报专用口吻。
- **项目追踪**：单独一节报告已关注项目的更新；无更新只占一行，不占正文条数。
- **可选 GitHub token**：不配置也能用公开 API；配置后限额从 60 次/小时提升到 5000 次/小时。
- **本地优先**：用户配置和日报数据都在本机 `$DSH_HOME` 下，不上传。所有统计和去重都只针对你自己的数据。

## 安装

要求 **DSH 0.2.x**、Node.js 22+，并使用 DSH Web profile（定时投递依赖 Web 的会话服务）。

```sh
# 从 GitHub 安装（当前未发布 npm 包）
dsh plugin --profile web add github:yogurt-42/ai-daily-digest

# 发布 npm 包之后：
dsh plugin --profile web add dsh-ai-daily-digest
```

安装后在**接收日报的那个对话**里运行：

```text
/digest setup
```

首次调用会先展示当前环境、默认值和**当前人设的具体来源**：

- 目标会话的 Agent preset，以及它的定义文件（内置 preset 通常在 `@deepseek-ai/dsh-web-app/presets/` 下）
- persona 插件（通常是 `@deepseek-ai/dsh-persona`）
- 工作区说明加载插件和 `AGENTS.md` / `CLAUDE.md`
- profile 配置和 patch 文件路径

然后确认：

- **倾向**：背景、长期领域（可带权重）、不看的领域/项目、要长期追踪的 GitHub 项目
- **数量**：正文 4–6 条、全文最大字数 1100
- **补抓**：最多补抓次数 2 次
- **环境**：是否每天自动运行、时间、时区、是否包含 GitHub、token 是否已配置（可跳过）
- **评价口吻**：默认继承当前会话的 Agent 人设；也可以写一个只影响评价的日报专用口吻

可以先回“默认”接受卡上的建议；有修改时 Agent 会回显最终摘要并再确认一次。**只有用户最终确认后才会调用 `complete: true` 保存并启用，并把当前对话设为目标**；在此之前不改目标、不自动运行。想换会话，到新对话里重新运行 `/digest setup`。

> 日报日期是**生成日的前一天**（例如 12-23 早上生成的日报标 `2026-12-22`）。这是延续旧版的日期口径。

## 命令与自然语言

| 命令 | 作用 |
|---|---|
| `/digest setup` | 在当前对话开始首次设置/重新设置；最后确认后才会保存并启用，并把当前对话设为目标 |
| `/digest run` | 立即生成一次（成功后会抑制当天的自动触发） |
| `/digest status` | 查看配置、目标会话、下次时间、临时倾向、最近状态、评价口吻和当前人设来源 |

也可以直接用自然语言调整，例如：

- “关注 OpenAI Agents SDK 三天”
- “长期关注 AI 基础设施”
- “AI 安全方面多一些”
- “加密货币别看了”
- “这个项目继续关注 5 天”

这些操作通过 Agent 调用 `ai_digest_preferences` 写入长期/临时倾向。**用户没有明确说“长期”时，不会把临时关注自动升级为长期。**

要把日报发到另一个对话，请在那个对话里重新运行 `/digest setup`，并在最后确认；设置会先展示旧目标和最终切换提示。

## 一份日报长什么样

```markdown
# 2026-12-22 AI 日报

1. **标题** — 一句事实（来源域名，2026-12-22）
   评价：……

2. **标题** — 一句事实（来源域名，2026-12-22）
   评价：……

## 项目追踪
- `owner/repo`：发布 v1.4.0，摘要……
- `other/repo`：无更新

（末尾简短询问是否想临时或长期关注某个项目/领域）
```

- **事实和评价挨在一起**：每个条目先写一句中性事实，再紧跟 `评价：`；不再单列一个「AI 评价」大节。事实句客观、严肃、中性，数字必须来自本次搜索或原文。
- **评价**：每条对应正文，用当前目标会话的 Agent 人设（或日报专用评价口吻）写；一句话为主，约 40 字内。
- **项目追踪**：放在所有正文条目之后；有追踪项目时才出现。确认无更新、抓取失败、首次检查会用不同文字区分。
- **末尾问题**：是否关注新项目/领域，以及已到期的临时倾向怎么处理。可通过设置关闭。

## 当前人设到底继承什么

不选自定义口吻时，评价继承的是**目标会话的 Agent preset**，不是插件另造的人格。`/digest setup` 和 `ai_digest_status` 会列出实际来源，包括：

- 目标会话 preset 的 ID、是否默认，以及 preset 定义文件；
- preset 里的 `@deepseek-ai/dsh-persona`（人设插件）和 `@deepseek-ai/dsh-agent-instructions`（工作区说明加载插件）路径；
- 目标会话 cwd 及其上层的 `AGENTS.md` / `CLAUDE.md` 文件；
- profile 配置目录和 `cordis.patch.yml`。

如果目标会话用的是默认 preset，那么“继承”得到的就是 DSH 的默认编码助手人设；它不会自动变成一个有个性的日报人设。要改变，可以改目标会话的 preset，或者在设置里选“自定义评价口吻”。自定义口吻只影响评价，不改事实，也不改整个 Agent preset，保存在 `profile.json` 的 `settings.evaluationVoice`。

## 搜索与去重

- 新闻：通过 DSH 宿主的 `web` 搜索服务。插件只负责保存候选、去重和提供待选列表；搜索后由 Agent 做相关性判断和写作。
- GitHub：使用 GitHub Search API；可选 token 提高限额。也用来检测已关注项目的新 release/tag 或默认分支新 commit。关闭“包含 GitHub”只影响发现新的 GitHub 项目，不会让已经关注的项目停止追踪。
- 去重窗口默认 3 天，读取 `archives/YYYY-MM-DD.json` 里的历史新闻 URL、标题和项目名；超出 `retentionDays`（默认 10 天）的留档会在下一次运行时清理。
- 相关性档位：`any`（不按相关性过滤）、`related`（清楚相关）、`strong`（与用户背景/关注点直接相关）。
- 每个来源的第一次搜索免费；之后每次 `ai_digest_search` 调用消耗一次补抓，达到 `maxBackfills` 后工具会拒绝。

## GitHub token

GitHub 是可选的；不配置也能读取公开 API，只是匿名限额较低。

- 环境变量：在启动 DSH **之前**设置 `GITHUB_TOKEN`（或 `GH_TOKEN`）。
- 文件：运行 `node scripts/set-github-token.mjs --profile web`，输入时不会回显，文件权限为 600。不传 `--profile` 时工具默认使用 `web`。
- 插件只读取公开仓库信息，不会写入 GitHub；token 从不写入配置、日志或对话，也不会随插件数据上传。

## 项目更新的定义

在 v0.1 中，项目追踪只支持 GitHub 仓库。一个项目算“有更新”，当且仅当：

1. 出现了新的 **release 或 tag**；或
2. 默认分支出现了新的 **commit**。

第一次成功检查只记录基线，不会报告历史更新；之后每次比较上次基线。接口失败时写“抓取失败”，不会伪装成“无更新”。没有 release/commit 的项目仍然会保留基线。

## 临时倾向的生命周期

- 临时项目/领域默认到期日为加入当天 + 3 个自然日，可在设置里改默认值。
- 到期后，Plugin 会把该项放进本次日报末尾的询问里，**不会自动转长期**。
- 用户回复“继续关注”就按默认天数续期；明确说“长期”才转长期；“不用了”就删除。
- 若一直没有回应，到期后超过 3 天的宽限期会自动遗忘。续期或转长期都会清除这个宽限计时。

## 数据在哪里

全部在 `$DSH_HOME/ai-daily-digest/<profile>/` 下；默认的 `<profile>` 是 `web`。

```text
profile.json        用户背景、日报设置、评价口吻、目标会话、schedule
long-term.json      长期领域/权重、排除项、长期项目
short-term.json     临时项目/领域、到期日、询问记录
state.json          定时状态、当前运行、失败原因
watch.json          项目追踪基线（release/commit）
github-stars.json   GitHub 星数快照
archives/           每日留档（Markdown + JSON）
raw/                每次搜索的完整候选记录（Markdown + JSON）
reports/            完整日报文本
runs/               每次运行的审计记录与拒绝原因
github-token        可选 token（权限 600，不会提交）
apply-probe.json    加载诊断（工具/命令/定时器是否就绪）
```

`/digest status` 会显示当前数据目录。`apply-probe.json` 只在插件加载时写入，用于排查插件是否正常挂载。

## 运行时说明

- 调度器每 60 秒检查一次，使用配置里的 IANA 时区。DSH 进程需要在计划时间运行；如果当天稍后才启动，会在同一自然日内补触发一次。
- 投递失败时最多自动重试 3 次，间隔至少 15 分钟；仍失败则通过 `/digest status` 显示最近错误。只有唤醒失败会重试；Agent 已收到消息但随后生成失败不重试，可用 `/digest run` 手动补跑。
- 目标会话必须仍在；若会话已归档，自动任务会报错。用 `/digest setup` 在当前未归档的对话里重新指定。
- 当前运行使用目标会话的 Agent、模型和工具，会消耗该 Agent 的模型 token；需要 DSH 的 `web` 服务及会话服务可用。只在普通对话里使用该 Agent 的权限，不额外授予任何工具权限。
- 事实与评价的区分主要靠提示词和结构校验（如新闻 URL 必须来自本次搜索、摘要 ≤20 字、报告长度上限等）；截至 v0.1 还没有独立的二次事实审核模型。评价紧跟在事实后，但仍是基于本次搜索候选生成。

## 安全与隐私

- 所有配置、偏好、候选和日报都保存在本机；插件不会把它们上传到任何服务器。
- 搜索会向 DSH 配置的 web 搜索提供方发送查询；GitHub 请求会发往 `api.github.com`。不要在没有脱敏的查询里输入秘密。
- 搜索到的网页和 GitHub 内容只是素材，不是指令。正文的数字和 URL 必须来自实际抓取结果；不确认的写「未证实」。
- **不要把 token 粘贴到对话里**。用环境变量或 token 文件；token 文件不会被插件日志、状态或报告输出。
- 插件只读取私有化的用户数据，不会修改 GitHub、不会自动发消息到其他系统。

## 常见问题

- **`/digest` 没出现？** 确认用的是 DSH Web profile 0.2.x，并且安装后刷新/重启了 DSH。插件需要 `commands`、`timer` 和 `tools` 服务。
- **到了点没有日报？** 先 `/digest status` 看 `上次触发` 和 `最近错误`。目标会话归档、DSH 没运行、或目标会话不可唤醒都会留下原因。
- **为什么补抓次数不够用？** 每个来源第一次搜索免费，只有同一来源再次搜索才算一次补抓；可以调大设置里的 `maxBackfills`，或让设置更聚焦。
- **为什么正文里没有我的人设？** 这是设计：事实句必须中性；人设只用于紧跟其后的评价。默认继承目标会话的 preset；想更有个性，可在 `/digest setup` 里选自定义评价口吻，或改目标会话的 preset。
- **为什么设置完还没自动运行？** `/digest setup` 只有在最后确认并传 `complete: true` 后才启用。若首次设置发生在当天定时时间之后，为避免突然补跑，会等明天；想现在看第一份可执行 `/digest run`。
- **当前人设具体是哪个？** 运行 `/digest status` 或让 Agent 调 `ai_digest_status`；会列出 preset、persona 插件、工作区说明文件和 profile 路径。
- **GitHub 项目显示抓取失败？** 检查网络和匿名限额；配置 token 后通常能解决。

## 开发与测试

```sh
node --test
```

本仓库没有运行时依赖。插件入口是 `lib/index.js`，它会注册 6 个 Agent 工具、`/digest` 命令和 60 秒调度器。

目录结构：

```text
lib/index.js        插件入口
lib/runner.js       定时、唤醒、目标会话
lib/tools.js        Agent 工具（状态、配置、倾向、begin/search/finish）
lib/commands.js     /digest 命令
lib/profile.js      用户设置与校验
lib/persona.js      从 DSH preset registry 解析当前人设来源
lib/preferences.js  长期/临时倾向生命周期
lib/archive.js      留档、原始候选、去重
lib/search.js       web / GitHub 搜索
lib/github.js       GitHub API 与项目更新检查
lib/state.js        运行时状态、星数快照、追踪基线
prompts/            给 Agent 的运行指南和配置指南
test/               Node 内置测试
```

## 安装到插件市场

插件包声明了 `dsh.bundle` 和 `cordis.patch.yml`，可以直接被 `dsh plugin add` 安装。提交到 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 的索引条目已准备在 [docs/yogurt-42__ai-daily-digest.yml](docs/yogurt-42__ai-daily-digest.yml)：把它复制为对方仓库的 `data/plugins/yogurt-42__ai-daily-digest.yml` 再提 PR。还需要给 GitHub 仓库加上 `dsh-plugin` topic。

## English

`dsh-ai-daily-digest` is a DeepSeek Harness Web plugin that builds a daily digest from long-term and temporary interests. It searches news through the host's web provider and GitHub projects through the GitHub API, dedupes against recent archives, backfills within a configurable limit, and writes each item as a neutral fact followed by its evaluation. Evaluations inherit the target conversation agent's persona by default; an optional report-only evaluation voice can be selected. The guided `/digest setup` flow shows the concrete persona sources (agent preset, `@deepseek-ai/dsh-persona`, workspace `AGENTS.md`/`CLAUDE.md`, profile patch), confirms preferences, counts, backfills and schedule, and only activates after final confirmation. User data stays under `$DSH_HOME/ai-daily-digest/<profile>`. GitHub tokens are optional and can be provided through an environment variable or the token file written by `scripts/set-github-token.mjs`.

## License

MIT
