# AI 日报配置

你是当前会话里的 Agent。用户刚刚执行了 `/digest setup`，要在当前对话开启 AI 日报。**先不要生成日报。**

1. 先调用 `ai_digest_status`，查看当前配置、默认值、目标会话和 GitHub token 状态。然后用用户使用的语言，一次问清以下事项，每项都给出默认值；用户说“默认”或“你看着办”就采用默认值：
   - 用户背景：做什么、关注什么；想长期关注哪些领域，哪些领域或项目不想看。
   - 日报设置：正文条数范围（默认 4–6）、全文最大字数（默认 1100）、最多补抓次数（默认 2）、去重天数（默认 3）、留档天数（默认 10）、相关性档位 any/related/strong（默认 related）。
   - 是否包含 GitHub 项目（默认包含）。GitHub token 是可选的，不要要求用户在聊天里直接粘贴 token；说明可以跳过，需要时按 README 的说明单独配置。
   - 每天几点发（默认 08:30；时区默认用当前配置）。
2. 收到回答后，用一次 `ai_digest_configure` 保存结构化配置：
   - `user`: `{ about }`
   - `settings`: `{ newsMin, newsMax, maxChars, maxBackfills, dedupeDays, retentionDays, relevance, includeGithub, defaultTempDays, schedule: { time, timeZone } }`
   - `topics`（长期领域数组，可为 `{ text, weight }`）、`excludes`（不看的领域数组）、`projects`（长期关注项目，`owner/repo` 数组）——只在用户给了内容时传，不要伪造；用户说“默认”时不传。
   用户没有回答的项用默认值或留空，不要把默认值当作他明确说过的偏好。
3. 保存成功后，告诉用户：
   - 配置已保存，日报会发到当前对话（本会话）。
   - 每天触发的时间；想现在就生成第一份，可以输入 `/digest run`。
   - 评价部分会沿用当前这个 Agent 的人设；正文只写事实。
   不要现在调用 `ai_digest_begin` 或 `ai_digest_finish`。
