# AI 日报 · dsh-ai-daily-digest

一个给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（`dsh`）使用的每日摘要插件。

它按你的**长期倾向**和**临时倾向**去搜索新闻与 GitHub 项目，先保存候选，再去重、评估相关性、在有限次数内补抓，最后写成一份「**正文事实 + 逐条 AI 评价**」的日报，并投递到你指定的对话。事实和评价严格分开；评价沿用该对话里 Agent 当前的人设（包括你安装的人设插件或 preset 配置）。

> 当前是 Step 1：日报以文字形式进入对话。独立的浏览分页在后续步骤中实现。

默认值：每天 08:30（主机时区）、正文 4–6 条、全文 ≤1100 字、最多补抓 2 次、去重 3 天、留档 10 天、相关性 `related`、包含 GitHub 项目、临时倾向 3 天、日报末尾询问兴趣。

## 功能

- **结构化偏好**：长期关注领域（带权重）、不看领域、长期项目；临时关注项目/领域（默认 3 天）。
- **先记录，再筛选**：每次搜索的候选都写入当天的 `raw/*.md` 和 JSON，便于复盘为什么某条被选或没被选。
- **去重与补抓**：默认与过去 3 天的日报去重；补抓有上限，第一次搜索每个来源免费。
- **事实与评价分开**：正文只允许可核验事实；AI 评价逐条对应，并继承当前 Agent 的人设。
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

Agent 会询问你的背景、长期/不看的领域、正文条数、字数、补抓次数、去重/留档天数、相关性档位、是否包含 GitHub、每天几点发送，然后写入结构化配置。当前对话会成为日报的目标会话；想换会话，到新对话里重新运行 `/digest setup`。

> 日报日期是**生成日的前一天**（例如 12-23 早上生成的日报标 `2026-12-22`）。这是延续旧版的日期口径。

## 命令与自然语言

| 命令 | 作用 |
|---|---|
| `/digest setup` | 在当前对话开始配置，并把当前对话设为日报目标 |
| `/digest run` | 立即生成一次（成功后会抑制当天的自动触发） |
| `/digest status` | 查看配置、目标会话、下次时间、临时倾向和最近状态 |

也可以直接用自然语言调整，例如：

- “关注 OpenAI Agents SDK 三天”
- “长期关注 AI 基础设施”
- “AI 安全方面多一些”
- “加密货币别看了”
- “这个项目继续关注 5 天”
- “日报发到 `<会话>`”

这些操作通过 Agent 调用 `ai_digest_preferences` 写入长期/临时倾向。**用户没有明确说“长期”时，不会把临时关注自动升级为长期。**

## 一份日报长什么样

```markdown
# 2026-12-22 AI 日报

## 正文
1. **标题** — 一句事实（来源域名，2026-12-22）
2. ...

## 项目追踪
- `owner/repo`：发布 v1.4.0，摘要……
- `other/repo`：无更新

## AI 评价
1. ...
2. ...

（末尾简短询问是否想临时或长期关注某个项目/领域）
```

- **正文**：客观、严肃、中性；不含人设语气、评价或建议。数字必须来自本次搜索或原文。
- **AI 评价**：逐条对应正文，用当前对话 Agent 的人设生成。
- **项目追踪**：有追踪项目时才出现。确认无更新、抓取失败、首次检查会用不同文字区分。
- **末尾问题**：是否关注新项目/领域，以及已到期的临时倾向怎么处理。可通过设置关闭。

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
profile.json        用户背景、日报设置、目标会话、schedule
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
- 日报的正文与评价分离主要靠提示词和结构校验（如新闻 URL 必须来自本次搜索、摘要 ≤20 字、报告长度上限等）；截至 v0.1 还没有独立的二次事实审核模型。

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
- **为什么正文里没有我的人设？** 这是设计：正文必须客观；人设只用于 AI 评价。如果你要改称呼或语气，改人设/preset 即可，影响下一条日报的评价。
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

`dsh-ai-daily-digest` is a DeepSeek Harness Web plugin that builds a daily digest from long-term and temporary interests. It searches news through the host's web provider and GitHub projects through the GitHub API, dedupes against recent archives, backfills within a configurable limit, keeps the fact section neutral, and writes per-item evaluations in the current conversation agent's persona. Reports are delivered into the conversation where `/digest setup` was run. User data stays under `$DSH_HOME/ai-daily-digest/<profile>`. GitHub tokens are optional and can be provided through an environment variable or the token file written by `scripts/set-github-token.mjs`.

## License

MIT
