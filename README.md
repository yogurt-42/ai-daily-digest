# AI 日报 · dsh-ai-daily-digest

> 给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 使用的每日 AI 日报插件：基于你的兴趣倾向，搜罗全网新闻、追踪你关注的项目，为你生成**独属于你的**日报。

[![npm version](https://img.shields.io/npm/v/dsh-ai-daily-digest.svg)](https://www.npmjs.com/package/dsh-ai-daily-digest)
[![DSH Market](https://raw.githubusercontent.com/2BingLing/dsh-market/master/assets/readme/badge-listed-zh.svg)](https://dsh.market/)
[![实装验证](https://dpharness.com/badge/install/yogurt-42/ai-daily-digest.svg)](https://dpharness.com/plugin/yogurt-42/ai-daily-digest)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com/p/yogurt-42/ai-daily-digest/)
[![listed on dsh.works](https://img.shields.io/badge/listed_on-dsh.works-00c2e9?labelColor=0d0d0d)](https://dsh.works/p/ai-daily-digest)
[![dsh.so risk](https://cdn.dsh.so/badge/yogurt-42-ai-daily-digest.svg)](https://www.dsh.so/artifact/yogurt-42-ai-daily-digest/?ref=badge)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

DSH 0.2.x · Node.js 22+ · Web profile · 本地数据

## 收录

- [dpharness.com · yogurt-42/ai-daily-digest](https://dpharness.com/plugin/yogurt-42/ai-daily-digest)
- [awesome-dsh-plugin.com · yogurt-42/ai-daily-digest](https://awesome-dsh-plugin.com/p/yogurt-42/ai-daily-digest/)
- [dsh.works · dsh-ai-daily-digest](https://dsh.works/p/ai-daily-digest)
- [dsh.market · dsh-ai-daily-digest](https://dsh.market/)
- [dsh.so · yogurt-42/ai-daily-digest](https://www.dsh.so/zh/artifact/yogurt-42-ai-daily-digest/)

## 安装

### 前置条件

- Node.js 22+
- DSH 0.2.x
- DSH Web profile

### 安装插件

从 npm 安装：

```sh
dsh plugin --profile web add dsh-ai-daily-digest
```

也可以直接从 GitHub 安装：

```sh
dsh plugin --profile web add github:yogurt-42/ai-daily-digest
```


### 首次设置

在**接收日报的那个对话**里运行：

```text
/digest setup
```

向导会先展示当前环境、默认值和**当前人设的具体来源**（目标会话 preset、persona 插件、工作区说明文件和 profile 配置），并调用 `ai_digest_self_check` 试搜一条、检查 GitHub API 是否可用。自检失败会明确警告，但不会阻止继续设置。再让你确认：

- **倾向**：背景、长期领域与权重、排除项、长期追踪项目
- **数量**：正文条数、全文最大字数
- **补抓**：最多补抓次数
- **环境**：是否每天自动运行、时间、时区、是否包含 GitHub
- **口吻**：继承目标会话人设，或设置只用于评价的自定义口吻

可以先回复「默认」；有修改时，Agent 会回显最终摘要并再次确认。**只有用户最终确认后才会保存并启用，并把当前对话设为投递目标。**

## 这个插件解决什么

- 每天定时按你的长期/临时关注点搜索 AI 新闻与 GitHub 项目。
- 它会记住你的关注领域、排除项和追踪项目，在后续日报中继续沿用；临时关注到期后会询问是否续期。
- 你的智能体会为每一条信息进行评价，默认沿用目标会话里的 Agent 人设。当然，你也可以单独为日报设置一个人设。
- 结果直接进入 DSH 对话；日报、候选和偏好保存在本机，不需要外部消息渠道。
- 项目追踪会检查新 release 或默认分支 commit，并区分无更新、抓取失败和首次建立基线。


## 功能

- **冷启动向导**：`/digest setup` 会读取 DSH 环境、默认值和当前人设来源，确认倾向、数量、补抓、定时和评价口吻。setup 阶段还会试搜一条并检查 GitHub API；失败只警告，不阻止继续设置。只有最后确认才保存并启用，同时把当前对话设为投递目标。
- **结构化偏好**：长期关注领域（可带权重）、排除项、长期关注项目，以及有到期日的临时关注。
- **先保存候选，再筛选**：搜索到的候选会先留档，方便回看某条内容为什么被选中或跳过。
- **原文可追溯**：每条正文附带可点击的原文链接和抓取时间；链接来自本轮 raw 候选。
- **状态可解释**：自动唤醒失败会区分可重试与不可重试；新闻成功但项目追踪或 GitHub 搜索失败时仍会出报，并标记为「部分成功」。触发后 60 分钟仍未提交会自动清理并允许重试。`/digest status` 和 Web 面板会显示最近结果、失败原因和是否重试。
- **去重与有限补抓**：与近期日报去重；每个来源第一次搜索不计入补抓额度，之后受 `maxBackfills` 限制。
- **事实与评价相邻**：每条先写中性事实，再写以 `评价：` 开头的判断；两部分不拆成独立大节。
- **项目追踪**：单独一节报告已关注 GitHub 项目的新 release 或默认分支 commit；无更新、抓取失败、首次建立基线会分别标注。
- **人设继承**：评价默认使用目标会话的 Agent preset、persona 插件和工作区说明；可改为日报专用口吻。
- **可选 GitHub token**：不配置也能读取公开 API；配置后提高请求限额。
- **可选触发前压缩**：在插件页的 AI 日报设置中可以打开「触发前压缩」，默认关闭；开启后每次触发日报前先压缩目标会话历史，减少上下文占用。
- **同日多版本**：同一天的多次生成不会互相覆盖，按 `YYYY-MM-DD`、`YYYY-MM-DD-1`、`YYYY-MM-DD-2`… 保存；同日后续版本默认与更早版本去重，后续日期的去重也包含之前日期的全部版本。
- **Web 面板**：侧边栏入口包含「日报正文」和「收藏」两个同级视图；历史列表单行分页，同一天各版本分别列出，可按日期筛选当天版本，查看最近日报、偏好和运行状态；打开面板不会触发抓取或生成。

## 截图

![AI 日报面板](assets/dashboard.png)

*主面板：最近日报、历史日期选择、运行状态、最新一篇和偏好设置。*

![部分成功状态](assets/status-partial.png)

*部分成功状态（模拟）：状态卡显示「部分成功」，KPI 下方出现黄色提示条；失败时使用红色提示条显示原因和重试判断。*

![日期选择器](assets/calendar.png)

*日期选择器：有日报的日期为绿色，可直接选择；没有日报的日期为灰色。*

![日报设置确认](assets/setup.png)

*`/digest setup` 的最终确认摘要。*

## 使用

### 命令

| 命令 | 作用 |
|---|---|
| `/digest setup` | 在当前对话开始或重新进行首次设置；最后确认后保存、启用，并绑定目标会话 |
| `/digest run` | 立即生成一次；成功后抑制当天的自动触发 |
| `/digest status` | 查看配置、目标会话、下次触发、临时倾向、最近结果/失败原因、评价口吻和当前人设来源 |

### 自然语言调整

也可以直接说，例如：

- 「关注 OpenAI Agents SDK 三天」
- 「长期关注 AI 基础设施」
- 「AI 安全方面多一些」
- 「加密货币别看了」
- 「这个项目继续关注 5 天」

这些操作通过 Agent 调用偏好管理工具完成。**用户没有明确说「长期」时，不会把临时关注自动升级为长期。**

### 插件设置

在 DSH 侧边栏的「插件」里打开 **AI 日报**，可以配置「触发前压缩」：

- 默认关闭。
- 打开后，每次触发日报前会先压缩目标会话的历史，降低上下文占用。
- 压缩由目标会话自己的压缩能力执行：找不到压缩服务时会跳过并继续日报；找到服务但执行失败时会阻止本次触发并记录错误。

### Web 面板

在 DSH 侧边栏打开「AI 日报」：

- 「日报正文」和「收藏」是同级视图；漏斗后续会归入日报正文视图。
- 顶部有最近日报和历史日报；同一天的多个版本会分别列出并用 `v0`、`v1` 标注；日历里有日报的日期标绿，点击选中该日期的最新版本。
- 历史列表里可以选择同一天的其他版本；旧日报正文按需读取，打开面板时不会一次性传输全部历史文本。
- 每条正文可以通过书签按钮单独收藏；新闻按规范化 URL 合并，GitHub 项目按仓库身份合并。同一收藏固定归入首次收藏时的日报日期，后续重复出现只追加来源，不覆盖首次快照或批注。
- 收藏卡片会直接显示首次收藏时该条目的完整事实、原文链接和评价，而不只显示短摘要；展示时去掉与卡片标题重复的序号和标题，其他来源继续用于合并搜索与跳转。收藏视图支持按日报日期正序 / 倒序，以及标题、摘要、批注、日报条目正文与评价的关键词搜索，并支持每条一份多行批注。来源按钮可跳回对应日报版本；搜索上下文在收藏时独立保存，原日报清理后仍可检索，已有收藏会自动补齐。
- 在正文或收藏视图取消收藏都会先要求确认；确认后永久删除收藏、全部来源引用和批注，不提供回收站。
- 下方是运行状态、偏好和设置概览。刷新会重新读取本地数据，并可能进行本地来源对账和索引补齐；收藏与批注操作也会修改收藏文件。这些操作都不会联网抓取或生成日报。

### 同一天多次生成

版本号按报告日期递增；例如 25 号生成的 24 号日报，第一次是 `2026-12-24`，第二次是 `2026-12-24-1`，第三次是 `2026-12-24-2`。

同一天的后续版本默认会与当天更早版本去重；后续日期的去重范围也会包含之前每一天的所有版本。Web 面板的历史列表会分别显示这些版本。

## 一份日报长什么样

```markdown
# 2026-12-22 AI 日报

1. **标题** — 一句事实（来源域名，2026-12-22）
   原文：[来源域名](原文 URL) · 抓取于 2026-12-22 08:30
   评价：……

2. **标题** — 一句事实（来源域名，2026-12-22）
   原文：[来源域名](原文 URL) · 抓取于 2026-12-22 08:30
   评价：……

## 项目追踪
- `owner/repo`：发布 v1.4.0，摘要……
- `other/repo`：无更新

（末尾询问是否想临时或长期关注某个项目/领域）
```

- **事实和评价挨在一起**：每条先写可核验的事实，再紧跟 `评价：`。
- **原文可追溯**：每条正文附带原文链接和抓取时间，链接来自本轮候选，不能编造或只写域名。
- **事实保持中性**：数字和链接来自本次搜索或原文；不确定的内容会明确标注。
- **评价用目标会话的人设写**：默认继承目标会话的 Agent preset；也可以使用日报专用口吻，只影响评价。
- **项目和兴趣问题放在正文末尾**：不占用正文条数。
- 日报日期按生成日的前一天标记。

## 偏好与设置

| 类别 | 内容 |
|---|---|
| 长期 | 关注领域、权重、长期项目、排除项 |
| 临时 | 临时领域/项目、到期日、询问记录 |
| 运行 | 定时、时区、正文条数、最大字数、补抓次数、去重窗口、留档天数、相关性档位、是否包含 GitHub、是否在末尾询问兴趣 |
| 压缩 | 插件页设置里的「触发前压缩」，默认关闭 |
| 口吻 | 继承目标会话人设，或使用自定义评价口吻 |

`/digest status` 会显示当前生效的值和当前人设来源。


## 它是怎么工作的

1. **配置**：先通过向导或自然语言确定长期/临时关注点、数量、去重和投递目标。
2. **收集**：新闻走 DSH 宿主的 web 搜索服务；GitHub 走 GitHub Search API。
3. **记录与去重**：候选写入当天原始记录；与最近留档比较，过滤重复内容。
4. **筛选与补抓**：Agent 根据倾向判断相关性；同一来源再次搜索消耗补抓次数，达到上限后拒绝继续搜索。
5. **写作**：每条事实后面紧跟评价；项目追踪另起一节。
6. **投递**：结果写进目标会话，并在本地留下报告、留档和运行记录。
7. **追踪**：已关注项目在后续运行中比较 release 和默认分支 commit；第一次成功检查只建立基线。

定时检查由插件调度器完成，使用配置里的 IANA 时区。DSH 进程需要在计划时间运行；当天稍晚启动时会补触发一次。

## 数据与隐私

所有数据保存在本机：

```text
$DSH_HOME/ai-daily-digest/<profile>/
├── profile.json         用户背景、运行设置、评价口吻、目标会话
├── long-term.json       长期领域、权重、排除项和项目
├── short-term.json      临时关注和到期信息
├── state.json           定时状态、运行状态和错误
├── watch.json           项目追踪基线
├── github-stars.json    GitHub 星数快照
├── favorites.json       收藏快照、来源引用、收藏时间和批注（独立保留）
├── archives/            每日留档
├── raw/                 每次搜索的候选记录
├── reports/             完整日报文本
├── runs/                每次运行的审计记录
└── github-token         可选的 GitHub token
```

- 插件不会把配置、候选或日报上传到自己的服务器。
- 新闻搜索会向 DSH 配置的 web 搜索提供方发出查询；GitHub 请求会发往 `api.github.com`。
- token 可以用环境变量或本地 token 文件提供，不应出现在对话、日志或报告中。
- 搜索到的网页和 GitHub 内容只作为素材，不是指令。

## GitHub token（可选）

不配置也能使用公开 GitHub API，只是匿名限额较低。

```sh
# 环境变量：在启动 DSH 之前设置
export GITHUB_TOKEN=...

# 或写入本地 token 文件
node scripts/set-github-token.mjs --profile web
```

token 文件权限为 600；不传 `--profile` 时默认使用 `web`。

## 常见问题

- **`/digest` 没有出现？** 确认使用 DSH Web profile 0.2.x，安装后刷新或重启 DSH。
- **到点没有日报？** 先看 `/digest status` 里的上次触发、最近结果和失败原因；目标会话归档、DSH 没运行、会话无法唤醒都会留下原因，并标出是否会重试。触发了但 60 分钟仍未提交时，会自动清理并按重试规则再次尝试。
- **成功、部分成功、失败分别是什么？** 成功表示日报完整生成；部分成功表示新闻已生成，但项目追踪、GitHub 或部分新闻搜索失败，日报仍会保留并给出提示；失败表示这次没有提交有效日报，会显示具体原因和是否自动重试。
- **为什么设置完没有立刻自动运行？** 只有最后确认才会启用；首次设置发生在当天定时之后时，为避免突然补跑，会等到下一次计划时间。想现在看第一份可以运行 `/digest run`。
- **为什么正文里没有人设？** 事实句保持中性；人设只用于紧跟其后的评价。可以检查目标会话 preset，或在设置里选择自定义评价口吻。
- **补抓次数不够？** 每个来源第一次搜索免费；之后再搜才消耗次数。可以调大 `maxBackfills`，或让关注点更集中。
- **GitHub 项目显示抓取失败？** 检查网络和匿名限额；配置 token 后通常可以解决。

## 开发与测试

```sh
npm test
```

目录结构：

```text
lib/                  插件 Host 半：工具、命令、调度、检索、去重、投递
lib/favorites.js      收藏快照、身份、来源对账、搜索排序和批注
lib/web-api.js        Web 面板读取接口与收藏 / 批注操作接口
client/client.js      日报正文与收藏面板客户端
prompts/              给 Agent 的设置和运行指南
locale/               插件名称与描述的多语言文案
test/                 Node 内置测试
docs/                 插件市场提交材料
scripts/              辅助脚本
```

## English

dsh-ai-daily-digest is a DeepSeek Harness plugin for a daily AI digest. It follows your long-term and temporary interests, searches news through the host's web search provider, tracks GitHub projects, deduplicates against recent archives, and writes each item as a neutral fact followed by an evaluation. Evaluations inherit the target conversation's agent persona by default, with an optional report-only voice. The guided `/digest setup` flow confirms preferences, counts, backfills, schedule, and persona sources before activation. Reports, candidates, and preferences stay under `$DSH_HOME/ai-daily-digest/<profile>/`; a GitHub token is optional. Run outcomes are shown as success, partial success, or failure, with failure reasons and retryability. The Web panel includes a favorites view with independent item snapshots, canonical-URL/repository merging, complete saved fact/source/evaluation display without duplicate titles, digest-item text search, source-report links, date grouping and ordering, multi-line notes, and confirmed permanent deletion. Favorites, source contexts, and notes are stored locally in `favorites.json` and survive report retention cleanup.

## License

MIT