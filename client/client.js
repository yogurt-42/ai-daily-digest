window.__ModuleLoader__.load({
  id: "dsh-ai-daily-digest",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const React = require("react");
    const h = React.createElement;
    const { useEffect, useRef, useState } = React;

    const name = "dsh-ai-daily-digest";
    const NS = "ai-digest";
    const PANEL_ID = "ai-digest";
    const inject = ["slots", "locale"];
    const HISTORY_PAGE = 5;

    const zh = {
      nav: "AI 日报",
      title: "AI 日报",
      subtitle: "只读预览 · 本地数据",
      readonly: "只读",
      refresh: "刷新",
      refreshing: "刷新中",
      loading: "正在读取本机日报数据…",
      loadError: "读取日报数据失败",
      retry: "重试",
      notConfigured: "日报尚未配置，请先在目标会话运行 /digest setup。",
      emptyReports: "还没有生成过日报。",
      nextRun: "下次触发",
      latestReport: "最近日报",
      articles: "正文",
      projects: "项目",
      chars: "字数",
      status: "状态",
      statusNormal: "正常",
      statusRunning: "生成中",
      statusError: "有错误",
      statusIdle: "待命",
      off: "已关闭",
      today: "今天",
      tomorrow: "明天",
      unitArticles: "条",
      unitProjects: "个",
      unitChars: "字",
      target: "目标",
      tracked: "关注",
      generatedAt: "生成于",
      previousAutoRun: "上次自动运行",
      lastError: "最近错误",
      statusSuccess: "成功",
      statusPartial: "部分成功",
      statusFailed: "失败",
      failureReason: "失败原因",
      autoRetry: "自动重试",
      retryable: "会自动重试",
      notRetryable: "不会自动重试",
      latestReportTitle: "最近一期",
      historyReportTitle: "历史日报",
      preferences: "偏好与设置",
      longTermTopics: "长期主题",
      temporaryTopics: "临时主题",
      expiredTemporaryTopics: "已到期",
      excludes: "排除",
      trackedProjects: "关注项目",
      voice: "评价口吻",
      inheritVoice: "继承目标会话人设",
      customVoice: "自定义",
      settings: "运行设置",
      settingsSchedule: "每日",
      settingsCounts: "正文",
      settingsBackfills: "补抓",
      settingsDedupe: "去重",
      days: "天",
      times: "次",
      noTopics: "暂无",
      noTemp: "暂无临时倾向",
      noExcludes: "暂无排除",
      noProjects: "暂无关注项目",
      maxChars: "上限",
      weight: "权重",
      history: "历史日报",
      historyHint: "点击切换查看",
      viewing: "查看中",
      footer: "数据来自本机 DSH profile，只读；不触发抓取或生成。",
      noReports: "还没有历史日报。",
      pickDate: "选择日期",
      latestShortcut: "最新",
      clearFilter: "取消筛选",
      historyPrev: "上一页",
      historyNext: "下一页",
      legendAvailable: "有日报",
      legendUnavailable: "无日报",
      calendarPrev: "上个月",
      calendarNext: "下个月",
      reportLoading: "正在载入这篇日报…",
      reportError: "读取失败",
      reportUnit: "篇",
      configCompactionTitle: "触发前压缩",
      configCompactionDesc: "在每次触发日报前先压缩目标会话的历史，减少上下文占用。默认关闭。",
      configCompactionNote: "找不到压缩服务时跳过；执行压缩失败时会阻止本次触发。",
      configCompactionLoading: "正在读取设置…",
      configCompactionReadOnly: "当前环境的设置为只读",
      configCompactionSaving: "正在保存…",
      configCompactionSaveFailed: "保存失败，请重试",
      configCompactionUnavailable: "当前环境不可用",
    };
    const en = {
      nav: "AI Digest",
      title: "AI Digest",
      subtitle: "Read-only preview · local data",
      readonly: "Read-only",
      refresh: "Refresh",
      refreshing: "Refreshing",
      loading: "Loading local digest data…",
      loadError: "Could not read digest data",
      retry: "Retry",
      notConfigured: "The digest is not configured yet. Run /digest setup in the target session.",
      emptyReports: "No digest has been generated yet.",
      nextRun: "Next run",
      latestReport: "Latest",
      articles: "Articles",
      projects: "Projects",
      chars: "Characters",
      status: "Status",
      statusNormal: "OK",
      statusRunning: "Running",
      statusError: "Error",
      statusIdle: "Idle",
      off: "Off",
      today: "Today",
      tomorrow: "Tomorrow",
      unitArticles: "items",
      unitProjects: "projects",
      unitChars: "chars",
      target: "Target",
      tracked: "tracked",
      generatedAt: "Generated",
      previousAutoRun: "Last auto run",
      lastError: "Last error",
      statusSuccess: "Success",
      statusPartial: "Partial",
      statusFailed: "Failed",
      failureReason: "Failure reason",
      autoRetry: "Auto retry",
      retryable: "Will retry",
      notRetryable: "Will not retry",
      latestReportTitle: "Latest report",
      historyReportTitle: "History report",
      preferences: "Preferences & settings",
      longTermTopics: "Long-term topics",
      temporaryTopics: "Temporary topics",
      expiredTemporaryTopics: "Expired",
      excludes: "Excluded",
      trackedProjects: "Tracked projects",
      voice: "Evaluation voice",
      inheritVoice: "Inherit target session persona",
      customVoice: "Custom",
      settings: "Run settings",
      settingsSchedule: "Daily",
      settingsCounts: "Articles",
      settingsBackfills: "Backfills",
      settingsDedupe: "Dedupe",
      days: "days",
      times: "times",
      noTopics: "None",
      noTemp: "No temporary interests",
      noExcludes: "Nothing excluded",
      noProjects: "No tracked projects",
      maxChars: "Max",
      weight: "Weight",
      history: "History",
      historyHint: "Click to switch report",
      viewing: "Viewing",
      footer: "Read from the local DSH profile. Read-only; no fetching or generation is triggered.",
      noReports: "No history yet.",
      pickDate: "Pick date",
      latestShortcut: "Latest",
      clearFilter: "Clear filter",
      historyPrev: "Previous page",
      historyNext: "Next page",
      legendAvailable: "Has report",
      legendUnavailable: "No report",
      calendarPrev: "Previous month",
      calendarNext: "Next month",
      reportLoading: "Loading this report…",
      reportError: "Could not load this report",
      reportUnit: "reports",
      configCompactionTitle: "Compact before run",
      configCompactionDesc: "Compact the target session history before each digest run to reduce context usage. Off by default.",
      configCompactionNote: "Skipped when no compaction service is available; a failed compaction blocks this trigger.",
      configCompactionLoading: "Loading settings…",
      configCompactionReadOnly: "Settings are read-only in this environment",
      configCompactionSaving: "Saving…",
      configCompactionSaveFailed: "Could not save. Try again.",
      configCompactionUnavailable: "Not available in this environment",
    };

    Object.assign(zh, {
      subtitle: "本地数据 · 收藏与批注",
      footer: "数据来自本机 DSH profile；收藏与批注独立保存，不随日报保留期清理。",
      reportView: "日报正文",
      favoritesView: "收藏",
      favorite: "收藏条目",
      unfavorite: "取消收藏",
      favoritesLoading: "正在读取收藏…",
      favoritesEmpty: "还没有收藏。可以在日报条目旁点击收藏。",
      favoritesSearchEmpty: "没有匹配当前关键词的收藏。",
      favoritesSearch: "搜索标题、摘要、批注或日报条目正文",
      favoritesSearchLabel: "搜索收藏",
      favoritesNewest: "日期倒序",
      favoritesOldest: "日期正序",
      favoritesSort: "排列顺序",
      favoritesCount: "条收藏",
      favoriteNews: "新闻",
      favoriteProject: "项目",
      favoritedAt: "收藏于",
      originalLink: "打开原文",
      sourceReports: "来源日报",
      sourceUnavailable: "这篇日报已超出保留期",
      addNote: "添加批注",
      editNote: "编辑批注",
      notePlaceholder: "写下这条收藏的批注…",
      saveNote: "保存批注",
      cancelEdit: "取消",
      removeTitle: "确认取消收藏",
      removeDescription: "取消后，这条收藏及其所有来源引用将被永久删除。",
      removeNoteWarning: "这条收藏的批注也会一并删除，且无法恢复。",
      confirmRemove: "永久删除",
      cancelRemove: "保留收藏",
      favoriteOperationFailed: "收藏操作失败",
    });
    Object.assign(en, {
      subtitle: "Local data · favorites and notes",
      footer: "Stored in the local DSH profile. Favorites and notes survive report retention cleanup.",
      reportView: "Digest",
      favoritesView: "Favorites",
      favorite: "Favorite item",
      unfavorite: "Remove favorite",
      favoritesLoading: "Loading favorites…",
      favoritesEmpty: "No favorites yet. Use the favorite action beside a digest item.",
      favoritesSearchEmpty: "No favorites match this search.",
      favoritesSearch: "Search titles, summaries, notes, or digest-item text",
      favoritesSearchLabel: "Search favorites",
      favoritesNewest: "Newest dates first",
      favoritesOldest: "Oldest dates first",
      favoritesSort: "Sort order",
      favoritesCount: "favorites",
      favoriteNews: "News",
      favoriteProject: "Project",
      favoritedAt: "Favorited",
      originalLink: "Open original",
      sourceReports: "Source reports",
      sourceUnavailable: "This report is beyond the retention period",
      addNote: "Add note",
      editNote: "Edit note",
      notePlaceholder: "Write a note about this favorite…",
      saveNote: "Save note",
      cancelEdit: "Cancel",
      removeTitle: "Remove favorite?",
      removeDescription: "This permanently deletes the favorite and all of its source references.",
      removeNoteWarning: "Its note will also be permanently deleted.",
      confirmRemove: "Delete permanently",
      cancelRemove: "Keep favorite",
      favoriteOperationFailed: "Favorite operation failed",
    });

    const CSS = `
      .aid-page {
        height: 100%;
        overflow: auto;
        box-sizing: border-box;
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        line-height: 1.6;
      }
      .aid-content {
        max-width: 1240px;
        margin: 0 auto;
        padding: 28px clamp(24px, 4vw, 48px) 48px;
      }
      .aid-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 18px;
      }
      .aid-title-wrap {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }
      .aid-title {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0;
        color: var(--dsw-alias-label-primary);
        font-size: 20px;
        font-weight: 500;
        line-height: 28px;
      }
      .aid-subtitle {
        margin: 0;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 16px;
      }
      .aid-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .aid-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 10px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: 999px;
        color: var(--dsw-alias-label-secondary);
        background: var(--dsw-alias-bg-layer-1, rgba(255, 255, 255, 0.03));
        font-size: 11px;
        line-height: 16px;
      }
      .aid-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        height: 28px;
        padding: 0 12px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.14));
        border-radius: 999px;
        color: var(--dsw-alias-label-secondary);
        background: transparent;
        font: inherit;
        font-size: 12px;
        line-height: 20px;
        cursor: pointer;
        transition: background-color 0.15s, color 0.15s, border-color 0.15s;
      }
      .aid-button:hover:not(:disabled) {
        color: var(--dsw-alias-label-primary);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.06));
      }
      .aid-button:disabled {
        opacity: 0.55;
        cursor: default;
      }
      .aid-button:focus-visible,
      .aid-history-card:focus-visible {
        outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4c8dff));
        outline-offset: 2px;
      }
      .aid-alert {
        margin: 0 0 12px;
        padding: 10px 12px;
        overflow-wrap: anywhere;
        border: 0.5px solid var(--dsw-alias-state-error-primary, #e06c75);
        border-radius: 12px;
        color: var(--dsw-alias-state-error-primary, #e06c75);
        background: rgba(224, 108, 117, 0.08);
        font-size: 12px;
        line-height: 20px;
      }
      .aid-alert-warn {
        border-color: var(--dsw-alias-state-warning-primary, #d9a441);
        color: var(--dsw-alias-state-warning-primary, #d9a441);
        background: rgba(217, 164, 65, 0.1);
      }
      .aid-kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
        margin-bottom: 12px;
      }
      .aid-card {
        box-sizing: border-box;
        min-width: 0;
        padding: 18px 20px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: var(--dsw-radius-lg, 12px);
        background: var(--dsw-alias-bg-layer-1, #191919);
      }
      .aid-kpi {
        padding: 16px 18px;
      }
      .aid-kpi-label {
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 16px;
      }
      .aid-kpi-value {
        margin-top: 6px;
        overflow: hidden;
        color: var(--dsw-alias-label-primary);
        font-size: 18px;
        font-weight: 600;
        line-height: 26px;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .aid-kpi-hint {
        margin-top: 4px;
        overflow: hidden;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 16px;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .aid-main-grid {
        display: grid;
        grid-template-columns: minmax(0, 2.05fr) minmax(300px, 1fr);
        align-items: start;
        gap: 12px;
        margin-bottom: 12px;
      }
      .aid-card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 14px;
      }
      .aid-card-title {
        display: flex;
        align-items: center;
        gap: 7px;
        margin: 0;
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        font-weight: 500;
        line-height: 20px;
      }
      .aid-card-title svg {
        flex: none;
        color: var(--dsw-alias-label-tertiary);
      }
      .aid-card-meta {
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 16px;
        white-space: nowrap;
      }
      .aid-report {
        overflow-wrap: anywhere;
        color: var(--dsw-alias-label-secondary);
        font-size: 13px;
        line-height: 22px;
      }
      .aid-report-title {
        margin: 0 0 14px;
        color: var(--dsw-alias-label-primary);
        font-size: 16px;
        font-weight: 600;
        line-height: 24px;
      }
      .aid-report-section {
        margin: 18px 0 8px;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        font-weight: 600;
        line-height: 18px;
      }
      .aid-report-p {
        margin: 0 0 8px;
      }
      .aid-report-p strong {
        color: var(--dsw-alias-label-primary);
        font-weight: 600;
      }
      .aid-report a {
        color: var(--dsw-alias-state-business-primary, #4c8dff);
        text-decoration: none;
      }
      .aid-report a:hover {
        text-decoration: underline;
      }
      .aid-report-gap {
        height: 4px;
      }
      .aid-section-label {
        margin: 16px 0 8px;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 16px;
      }
      .aid-section-label.aid-first {
        margin-top: 0;
      }
      .aid-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .aid-chip {
        display: inline-flex;
        align-items: center;
        max-width: 100%;
        padding: 4px 9px;
        overflow-wrap: anywhere;
        border-radius: 999px;
        color: var(--dsw-alias-label-secondary);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.06));
        font-size: 12px;
        line-height: 18px;
      }
      .aid-chip-expired {
        opacity: 0.7;
      }
      .aid-muted {
        margin: 0;
        color: var(--dsw-alias-label-tertiary);
        font-size: 12px;
        line-height: 20px;
      }
      .aid-divider {
        height: 0.5px;
        margin: 16px 0;
        background: var(--dsw-alias-border-l4, rgba(255, 255, 255, 0.08));
      }
      .aid-history-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 12px;
      }
      .aid-history-card {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        width: 100%;
        box-sizing: border-box;
        padding: 14px 16px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: 12px;
        color: inherit;
        background: transparent;
        font: inherit;
        text-align: left;
        cursor: pointer;
        transition: background-color 0.15s, border-color 0.15s;
      }
      .aid-history-card:hover {
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.04));
      }
      .aid-history-card[aria-pressed="true"] {
        border-color: var(--dsw-alias-state-business-primary, #4c8dff);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.05));
      }
      .aid-history-date {
        color: var(--dsw-alias-label-primary);
        font-size: 14px;
        font-weight: 600;
        line-height: 22px;
      }
      .aid-history-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 16px;
      }
      .aid-history-selected {
        color: var(--dsw-alias-state-business-primary, #4c8dff);
        font-size: 11px;
        line-height: 16px;
      }
      .aid-history {
        margin-bottom: 12px;
      }
      .aid-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        min-height: 260px;
        padding: 24px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: var(--dsw-radius-lg, 12px);
        color: var(--dsw-alias-label-tertiary);
        background: var(--dsw-alias-bg-layer-1, #191919);
        font-size: 13px;
        line-height: 22px;
        text-align: center;
      }
      .aid-state-title {
        margin: 0;
        color: var(--dsw-alias-label-secondary);
        font-size: 14px;
        font-weight: 500;
        line-height: 22px;
      }
      .aid-footer {
        margin-top: 18px;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 18px;
      }
      .aid-history-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
      }
      .aid-datepicker {
        position: relative;
      }
      .aid-date-range {
        display: flex;
        align-items: center;
        gap: 8px;
        height: 32px;
        box-sizing: border-box;
        padding: 0 10px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: 8px;
        color: var(--dsw-alias-label-primary);
        background: transparent;
        font: inherit;
        font-size: 12px;
        line-height: 30px;
        white-space: nowrap;
        cursor: pointer;
      }
      .aid-date-range:hover {
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.04));
      }
      .aid-date-range-caret {
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 1;
      }
      .aid-date-shortcut {
        height: 32px;
        box-sizing: border-box;
        padding: 0 11px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: 8px;
        color: var(--dsw-alias-label-secondary);
        background: transparent;
        font: inherit;
        font-size: 12px;
        line-height: 30px;
        cursor: pointer;
      }
      .aid-date-shortcut:hover {
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.04));
      }
      .aid-datepicker-popover {
        position: absolute;
        top: 40px;
        left: 0;
        z-index: 30;
        width: 288px;
        box-sizing: border-box;
        padding: 14px 14px 0;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.16));
        border-radius: 12px;
        background: var(--dsw-alias-bg-layer-2, #232323);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
      }
      .aid-cal-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
      }
      .aid-cal-title {
        color: var(--dsw-alias-label-primary);
        font-size: 14px;
        font-weight: 600;
        line-height: 24px;
      }
      .aid-cal-nav {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 6px;
        color: var(--dsw-alias-label-secondary);
        background: transparent;
        font: inherit;
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
      }
      .aid-cal-nav:hover {
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.04));
      }
      .aid-cal-weekdays,
      .aid-cal-days {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 2px;
      }
      .aid-cal-weekday {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 24px;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 1;
      }
      .aid-cal-day,
      .aid-cal-empty {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 32px;
        box-sizing: border-box;
        border: 1px solid transparent;
        border-radius: 8px;
        font: inherit;
        font-size: 12px;
        line-height: 1;
      }
      .aid-cal-day {
        padding: 0;
        color: var(--dsw-alias-label-primary);
        background: transparent;
        cursor: pointer;
      }
      .aid-cal-day:hover:not(:disabled) {
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.04));
      }
      .aid-cal-day.has-report {
        color: var(--dsw-alias-state-success-primary, #22c55e);
      }
      .aid-cal-day:disabled {
        color: var(--dsw-alias-label-tertiary);
        opacity: 0.45;
        cursor: default;
      }
      .aid-cal-day.is-selected {
        border-color: var(--dsw-alias-state-success-primary, #22c55e);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.05));
        font-weight: 600;
      }
      .aid-cal-day.is-today {
        font-weight: 600;
      }
      .aid-cal-footer {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-top: 12px;
        padding: 10px 0 12px;
        border-top: 0.5px solid var(--dsw-alias-border-l4, rgba(255, 255, 255, 0.08));
        color: var(--dsw-alias-label-tertiary);
        font-size: 12px;
        line-height: 18px;
      }
      .aid-cal-legend {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .aid-cal-legend-dot {
        flex: none;
        width: 6px;
        height: 6px;
        border-radius: 50%;
      }
      .aid-cal-legend-dot.is-available {
        background: var(--dsw-alias-state-success-primary, #22c55e);
      }
      .aid-cal-legend-dot.is-unavailable {
        background: var(--dsw-alias-label-tertiary);
      }
      .aid-date-range:focus-visible,
      .aid-date-shortcut:focus-visible,
      .aid-cal-nav:focus-visible,
      .aid-cal-day:focus-visible {
        outline: 1px solid var(--dsw-alias-state-business-primary, #4c8dff);
        outline-offset: 1px;
      }
      .aid-history-pager {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-left: auto;
      }
      .aid-pager-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        padding: 0;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: 8px;
        color: var(--dsw-alias-label-primary);
        background: transparent;
        font: inherit;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
      }
      .aid-pager-button:hover:not(:disabled) {
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.04));
      }
      .aid-pager-button:disabled {
        opacity: 0.35;
        cursor: default;
      }
      .aid-pager-button:focus-visible {
        outline: 1px solid var(--dsw-alias-state-business-primary, #4c8dff);
        outline-offset: 1px;
      }
      .aid-pager-count {
        min-width: 38px;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 18px;
        text-align: center;
        font-variant-numeric: tabular-nums;
      }
      .aid-history-list {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 10px;
        overflow: hidden;
      }
      .aid-history-list .aid-history-card {
        width: 100%;
        min-width: 0;
        height: 100px;
      }
      .aid-link-button {
        padding: 0;
        border: 0;
        color: var(--dsw-alias-state-business-primary, #4c8dff);
        background: transparent;
        font: inherit;
        font-size: 12px;
        line-height: 20px;
        cursor: pointer;
      }
      .aid-link-button:hover {
        text-decoration: underline;
      }
      .aid-report-loading {
        padding: 8px 0;
      }
      .aid-report-error {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
      }
      .aid-config {
        max-width: 720px;
      }
      .aid-config-card {
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        width: 100%;
        padding: 16px 18px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: var(--dsw-radius-lg, 12px);
        color: inherit;
        background: var(--dsw-alias-bg-layer-1, #191919);
        font: inherit;
        text-align: left;
        cursor: pointer;
        transition: background-color 0.15s, border-color 0.15s;
      }
      .aid-config-card:hover:not(:disabled) {
        border-color: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.18));
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.05));
      }
      .aid-config-card:focus-visible {
        outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4c8dff));
        outline-offset: 2px;
      }
      .aid-config-card:disabled {
        opacity: 0.6;
        cursor: default;
      }
      .aid-config-copy {
        min-width: 0;
      }
      .aid-config-title {
        display: block;
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        font-weight: 500;
        line-height: 20px;
      }
      .aid-config-desc {
        display: block;
        margin-top: 4px;
        color: var(--dsw-alias-label-tertiary);
        font-size: 12px;
        line-height: 20px;
      }
      .aid-config-note {
        margin: 10px 2px 0;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        line-height: 16px;
      }
      .aid-config-note[role="alert"] {
        color: var(--dsw-alias-state-error-primary, #e06c75);
      }
      .aid-switch {
        flex: none;
        position: relative;
        display: inline-flex;
        align-items: center;
        width: 40px;
        height: 24px;
        margin-top: 1px;
        padding: 0;
        border: 0;
        border-radius: 999px;
        background: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.2));
        transition: background-color 0.15s;
      }
      .aid-switch.is-on {
        background: var(--dsw-alias-state-business-primary, #4c8dff);
      }
      .aid-switch-knob {
        width: 18px;
        height: 18px;
        margin-left: 3px;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
        transition: transform 0.15s;
      }
      .aid-switch.is-on .aid-switch-knob {
        transform: translateX(16px);
      }
      .aid-history-version {
        display: inline-flex;
        align-items: center;
        margin-left: 6px;
        padding: 1px 6px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: 999px;
        color: var(--dsw-alias-label-tertiary);
        font-size: 10px;
        line-height: 16px;
      }
      .aid-view-tabs {
        display: inline-flex;
        gap: 4px;
        box-sizing: border-box;
        margin-bottom: 16px;
        padding: 4px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: 10px;
        background: var(--dsw-alias-bg-layer-1, #191919);
      }
      .aid-view-tab {
        min-width: 96px;
        height: 32px;
        padding: 0 16px;
        border: 0;
        border-radius: 7px;
        color: var(--dsw-alias-label-tertiary);
        background: transparent;
        font: inherit;
        font-size: 12px;
        cursor: pointer;
      }
      .aid-view-tab[aria-selected="true"] {
        color: var(--dsw-alias-label-primary);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.08));
        font-weight: 500;
      }
      .aid-view-tab:focus-visible,
      .aid-favorite-toggle:focus-visible,
      .aid-favorite-source:focus-visible {
        outline: 2px solid var(--dsw-focus-ring-color, #4c8dff);
        outline-offset: 2px;
      }
      .aid-report-entry {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        margin: 0 -8px;
        padding: 2px 8px;
        border-radius: 8px;
        scroll-margin-top: 24px;
      }
      .aid-report-entry:target {
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.05));
      }
      .aid-report-entry .aid-report-p {
        flex: 1;
        min-width: 0;
      }
      .aid-favorite-toggle {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        margin-top: -4px;
        padding: 0;
        border: 0;
        border-radius: 8px;
        color: var(--dsw-alias-label-tertiary);
        background: transparent;
        cursor: pointer;
        transition: color 0.15s, background-color 0.15s;
      }
      .aid-favorite-toggle:hover:not(:disabled) {
        color: var(--dsw-alias-label-primary);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.07));
      }
      .aid-favorite-toggle.is-favorited {
        color: var(--dsw-alias-state-warning-primary, #e5a84b);
      }
      .aid-favorite-toggle:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .aid-favorites-toolbar {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 18px;
      }
      .aid-favorites-search {
        flex: 1;
        min-width: 0;
      }
      .aid-favorites-search input {
        width: 100%;
        height: 36px;
        box-sizing: border-box;
        padding: 0 12px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.14));
        border-radius: 9px;
        outline: 0;
        color: var(--dsw-alias-label-primary);
        background: var(--dsw-alias-bg-layer-1, #191919);
        font: inherit;
        font-size: 12px;
      }
      .aid-favorites-search input:focus {
        border-color: var(--dsw-alias-state-business-primary, #4c8dff);
      }
      .aid-favorite-group {
        margin-bottom: 20px;
      }
      .aid-favorite-group-head {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        font-weight: 600;
      }
      .aid-favorite-group-count {
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
        font-weight: 400;
      }
      .aid-favorite-list {
        display: grid;
        gap: 10px;
      }
      .aid-favorite-card {
        box-sizing: border-box;
        padding: 16px 18px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.12));
        border-radius: var(--dsw-radius-lg, 12px);
        background: var(--dsw-alias-bg-layer-1, #191919);
      }
      .aid-favorite-title-row {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .aid-favorite-title-wrap {
        min-width: 0;
      }
      .aid-favorite-title {
        display: inline;
        color: var(--dsw-alias-label-primary);
        font-size: 14px;
        font-weight: 600;
        line-height: 22px;
        text-decoration: none;
        overflow-wrap: anywhere;
      }
      a.aid-favorite-title:hover {
        color: var(--dsw-alias-state-business-primary, #4c8dff);
      }
      .aid-favorite-kind {
        display: inline-flex;
        margin-left: 8px;
        padding: 1px 7px;
        border-radius: 999px;
        color: var(--dsw-alias-label-tertiary);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.06));
        font-size: 10px;
        font-weight: 400;
        vertical-align: 1px;
      }
      .aid-favorite-meta {
        margin-top: 5px;
        color: var(--dsw-alias-label-tertiary);
        font-size: 11px;
      }
      .aid-favorite-summary {
        margin: 10px 0 0;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 20px;
        white-space: pre-wrap;
      }
      .aid-favorite-context {
        margin-top: 12px;
        padding-top: 12px;
        border-top: 0.5px solid var(--dsw-alias-border-l4, rgba(255, 255, 255, 0.08));
      }
      .aid-favorite-context .aid-report-p:last-child {
        margin-bottom: 0;
      }
      .aid-favorite-note {
        margin: 12px 0 0;
        padding: 10px 12px;
        border-left: 2px solid var(--dsw-alias-state-business-primary, #4c8dff);
        border-radius: 0 8px 8px 0;
        color: var(--dsw-alias-label-secondary);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.04));
        font-size: 12px;
        line-height: 20px;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      .aid-favorite-actions,
      .aid-favorite-sources,
      .aid-note-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 12px;
      }
      .aid-favorite-source {
        padding: 2px 8px;
        border: 0;
        border-radius: 999px;
        color: var(--dsw-alias-state-business-primary, #4c8dff);
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.05));
        font: inherit;
        font-size: 11px;
        cursor: pointer;
      }
      .aid-favorite-source:disabled {
        color: var(--dsw-alias-label-tertiary);
        cursor: default;
        text-decoration: line-through;
      }
      .aid-note-editor {
        margin-top: 12px;
      }
      .aid-note-editor textarea {
        width: 100%;
        min-height: 96px;
        box-sizing: border-box;
        resize: vertical;
        padding: 10px 12px;
        border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.16));
        border-radius: 9px;
        outline: 0;
        color: var(--dsw-alias-label-primary);
        background: var(--dsw-alias-bg-layer-2, #232323);
        font: inherit;
        font-size: 12px;
        line-height: 20px;
      }
      .aid-note-editor textarea:focus {
        border-color: var(--dsw-alias-state-business-primary, #4c8dff);
      }
      .aid-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 100;
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        padding: 24px;
        background: rgba(0, 0, 0, 0.58);
      }
      .aid-modal {
        width: min(440px, 100%);
        box-sizing: border-box;
        padding: 22px;
        border: 0.5px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.18));
        border-radius: 14px;
        background: var(--dsw-alias-bg-layer-2, #232323);
        box-shadow: 0 20px 56px rgba(0, 0, 0, 0.42);
      }
      .aid-modal-title {
        margin: 0 0 10px;
        color: var(--dsw-alias-label-primary);
        font-size: 16px;
        font-weight: 600;
      }
      .aid-modal-copy {
        margin: 0;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 20px;
      }
      .aid-modal-warning {
        margin: 12px 0 0;
        color: var(--dsw-alias-state-warning-primary, #e5a84b);
        font-size: 12px;
        line-height: 20px;
      }
      .aid-modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 20px;
      }
      .aid-button-danger {
        border-color: var(--dsw-alias-state-error-primary, #e06c75);
        color: var(--dsw-alias-state-error-primary, #e06c75);
      }
      @media (max-width: 640px) {
        .aid-favorites-toolbar,
        .aid-favorite-title-row {
          align-items: stretch;
          flex-direction: column;
        }
        .aid-favorites-toolbar .aid-button {
          align-self: flex-start;
        }
        .aid-view-tabs {
          display: flex;
        }
        .aid-view-tab {
          flex: 1;
          min-width: 0;
        }
      }
      @media (max-width: 980px) {
        .aid-main-grid {
          grid-template-columns: 1fr;
        }
      }
      @media (max-width: 640px) {
        .aid-content {
          padding: 22px 18px 36px;
        }
        .aid-header {
          flex-direction: column;
        }
        .aid-kpi-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
    `;

    function installStyles() {
      if (typeof document === "undefined" || !document.head) return () => {};
      const style = document.createElement("style");
      style.setAttribute("data-plugin", "dsh-ai-daily-digest");
      style.textContent = CSS;
      document.head.appendChild(style);
      return () => {
        if (style.parentNode === document.head) document.head.removeChild(style);
      };
    }

    function formatNumber(value) {
      const n = Number(value);
      return Number.isFinite(n) ? n.toLocaleString() : "—";
    }

    function formatDateTime(value) {
      if (!value) return "";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return String(value);
      const pad = (n) => String(n).padStart(2, "0");
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    function pad2(value) {
      return String(value).padStart(2, "0");
    }

    function dateKeyOf(date) {
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
    }

    function reportCacheKey(report) {
      const version = Number.isInteger(report?.version) ? report.version : 0;
      return `${report?.date || ""}#${version}`;
    }

    function monthDisplay(year, month) {
      return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long" }).format(
        new Date(year, month - 1, 1),
      );
    }

    const WEEKDAYS = Array.from({ length: 7 }, (_, index) =>
      new Intl.DateTimeFormat(undefined, { weekday: "narrow" }).format(new Date(2024, 0, 7 + index)),
    );

    function textOf(item) {
      if (typeof item === "string") return item;
      if (!item || typeof item !== "object") return "";
      for (const key of ["text", "title", "name", "value", "repo", "project"]) {
        if (typeof item[key] === "string" && item[key].trim()) return item[key];
      }
      return "";
    }

    function inlineText(value) {
      return String(value ?? "")
        .split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|<https?:\/\/[^>\s]+>)/g)
        .map((part, index) => {
          if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
            return h("strong", { key: index }, part.slice(2, -2));
          }
          const markdownLink = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
          if (markdownLink) {
            return h(
              "a",
              {
                key: index,
                href: markdownLink[2],
                target: "_blank",
                rel: "noopener noreferrer",
              },
              markdownLink[1],
            );
          }
          const autoLink = part.match(/^<(https?:\/\/[^>]+)>$/);
          if (autoLink) {
            return h(
              "a",
              {
                key: index,
                href: autoLink[1],
                target: "_blank",
                rel: "noopener noreferrer",
              },
              autoLink[1],
            );
          }
          return part;
        });
    }

    async function favoriteRequest(action, payload = {}) {
      const response = await fetch(`api/ai-daily-digest/favorites/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      let body = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      if (!response.ok || !body || body.ok !== true) {
        throw new Error(body?.error?.message || `HTTP ${response.status}`);
      }
      return body.value;
    }

    function BookmarkIcon({ filled = false, size = 17 }) {
      return h(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          fill: filled ? "currentColor" : "none",
          "aria-hidden": "true",
          focusable: "false",
        },
        h("path", {
          d: "M6.5 4.5c0-.83.67-1.5 1.5-1.5h8c.83 0 1.5.67 1.5 1.5v16l-5.5-3.8-5.5 3.8v-16Z",
          stroke: "currentColor",
          strokeWidth: 1.6,
          strokeLinejoin: "round",
        }),
      );
    }

    function renderReportLines(text, options = {}) {
      const items = Array.isArray(options.items) ? options.items : [];
      const favoriteIds = options.favoriteIds || new Set();
      const used = new Set();
      return String(text ?? "")
        .split(/\r?\n/)
        .map((line, index) => {
          const trimmed = line.trim();
          if (!trimmed) return h("div", { key: index, className: "aid-report-gap" });
          if (trimmed.startsWith("# ")) {
            return h("h2", { key: index, className: "aid-report-title" }, inlineText(trimmed.slice(2)));
          }
          if (trimmed.startsWith("## ")) {
            return h("h3", { key: index, className: "aid-report-section" }, inlineText(trimmed.slice(3)));
          }
          if (trimmed.startsWith("### ")) {
            return h("h3", { key: index, className: "aid-report-section" }, inlineText(trimmed.slice(4)));
          }
          const item = items.find((candidate) => {
            if (!candidate?.id || used.has(candidate.id)) return false;
            if (candidate.url && trimmed.includes(candidate.url)) return true;
            if (candidate.kind === "project" && candidate.repo && trimmed.includes(candidate.repo)) return true;
            return candidate.title && trimmed.includes(`**${candidate.title}**`);
          });
          if (!item) return h("p", { key: index, className: "aid-report-p" }, inlineText(trimmed));
          used.add(item.id);
          const favorited = favoriteIds.has(item.id);
          return h(
            "div",
            {
              key: index,
              id: `aid-favorite-${item.id}`,
              className: "aid-report-entry",
            },
            h("p", { className: "aid-report-p" }, inlineText(trimmed)),
            h(
              "button",
              {
                type: "button",
                className: `aid-favorite-toggle${favorited ? " is-favorited" : ""}`,
                title: favorited ? options.t("unfavorite") : options.t("favorite"),
                "aria-label": favorited ? options.t("unfavorite") : options.t("favorite"),
                "aria-pressed": favorited,
                disabled: options.busyOperation?.id === item.id,
                onClick: () => options.onToggle(item, favorited),
              },
              h(BookmarkIcon, { filled: favorited }),
            ),
          );
        });
    }

    function isHttpUrl(value) {
      try {
        const url = new URL(String(value ?? "").trim());
        return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
      } catch {
        return false;
      }
    }

    function favoriteContextBody(text) {
      const lines = String(text ?? "").split(/\r?\n/);
      if (!lines.length) return "";
      const first = lines[0]
        .replace(/^\s*\d+\.\s+\*\*[^*]+\*\*\s*(?:[—–-]\s*)?/, "")
        .replace(/^\s*-\s+`[^`]+`\s*[:：]?\s*/, "");
      return (first.trim() ? [first, ...lines.slice(1)] : lines.slice(1)).join("\n");
    }

    function FavoritesView({
      items,
      loading,
      busyOperation,
      reportKeys,
      onRemove,
      onNote,
      onSource,
      t,
    }) {
      const [query, setQuery] = useState("");
      const [order, setOrder] = useState("desc");
      const [editingId, setEditingId] = useState(null);
      const [draft, setDraft] = useState("");
      const direction = order === "asc" ? 1 : -1;
      const terms = query.normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
      const visible = items
        .filter((item) => {
          if (!terms.length) return true;
          const contextText = Object.values(item.searchContexts || {}).join("\n");
          const haystack = `${item.title}\n${item.summary}\n${item.note}\n${contextText}`.normalize("NFKC").toLowerCase();
          return terms.every((term) => haystack.includes(term));
        })
        .slice()
        .sort((a, b) => direction * (
          String(a.primarySource?.date || "").localeCompare(String(b.primarySource?.date || "")) ||
          String(a.favoritedAt || "").localeCompare(String(b.favoritedAt || "")) ||
          String(a.title || "").localeCompare(String(b.title || ""))
        ));
      const groups = [];
      for (const item of visible) {
        const date = item.primarySource?.date || "";
        let group = groups.find((entry) => entry.date === date);
        if (!group) {
          group = { date, items: [] };
          groups.push(group);
        }
        group.items.push(item);
      }

      async function saveNote(item) {
        const saved = await onNote(item.id, draft);
        if (saved) {
          setEditingId(null);
          setDraft("");
        }
      }

      return h(
        "section",
        { "aria-label": t("favoritesView") },
        h(
          "div",
          { className: "aid-favorites-toolbar" },
          h(
            "div",
            { className: "aid-favorites-search" },
            h("input", {
              type: "search",
              value: query,
              placeholder: t("favoritesSearch"),
              "aria-label": t("favoritesSearchLabel"),
              onChange: (event) => setQuery(event.target.value),
            }),
          ),
          h(
            "button",
            {
              type: "button",
              className: "aid-button",
              "aria-label": t("favoritesSort"),
              onClick: () => setOrder((current) => (current === "desc" ? "asc" : "desc")),
            },
            order === "desc" ? t("favoritesNewest") : t("favoritesOldest"),
          ),
        ),
        loading
          ? h("div", { className: "aid-state" }, h("p", { className: "aid-state-title" }, t("favoritesLoading")))
          : !items.length
            ? h("div", { className: "aid-state" }, h("p", { className: "aid-state-title" }, t("favoritesEmpty")))
            : !groups.length
              ? h("div", { className: "aid-state" }, h("p", { className: "aid-state-title" }, t("favoritesSearchEmpty")))
              : groups.map((group) =>
                  h(
                    "div",
                    { key: group.date, className: "aid-favorite-group" },
                    h(
                      "div",
                      { className: "aid-favorite-group-head" },
                      group.date,
                      h("span", { className: "aid-favorite-group-count" }, `${group.items.length} ${t("favoritesCount")}`),
                    ),
                    h(
                      "div",
                      { className: "aid-favorite-list" },
                      group.items.map((item) => {
                        const busy = busyOperation?.id === item.id;
                        const editing = editingId === item.id;
                        const primaryKey = `${item.primarySource?.date || ""}#${item.primarySource?.version ?? 0}`;
                        const primaryContext = item.searchContexts?.[primaryKey] || Object.values(item.searchContexts || {})[0] || "";
                        const title = /^https?:\/\//.test(item.url || "")
                          ? h("a", { className: "aid-favorite-title", href: item.url, target: "_blank", rel: "noopener noreferrer" }, item.title)
                          : h("span", { className: "aid-favorite-title" }, item.title);
                        return h(
                          "article",
                          { key: item.id, className: "aid-favorite-card" },
                          h(
                            "div",
                            { className: "aid-favorite-title-row" },
                            h(
                              "div",
                              { className: "aid-favorite-title-wrap" },
                              title,
                              h("span", { className: "aid-favorite-kind" }, t(item.kind === "project" ? "favoriteProject" : "favoriteNews")),
                              h(
                                "div",
                                { className: "aid-favorite-meta" },
                                `${item.source || item.url} · ${t("favoritedAt")} ${formatDateTime(item.favoritedAt)}`,
                              ),
                            ),
                            h(
                              "button",
                              {
                                type: "button",
                                className: "aid-favorite-toggle is-favorited",
                                title: t("unfavorite"),
                                "aria-label": t("unfavorite"),
                                disabled: busy,
                                onClick: () => onRemove(item),
                              },
                              h(BookmarkIcon, { filled: true }),
                            ),
                          ),
                          primaryContext
                            ? h("div", { className: "aid-report aid-favorite-context" }, renderReportLines(favoriteContextBody(primaryContext), { t }))
                            : item.summary
                              ? h("p", { className: "aid-favorite-summary" }, item.summary)
                              : null,
                          item.note && !editing ? h("div", { className: "aid-favorite-note" }, item.note) : null,
                          editing
                            ? h(
                                "div",
                                { className: "aid-note-editor" },
                                h("textarea", {
                                  value: draft,
                                  maxLength: 4000,
                                  placeholder: t("notePlaceholder"),
                                  onChange: (event) => setDraft(event.target.value),
                                }),
                                h(
                                  "div",
                                  { className: "aid-note-actions" },
                                  h("button", { type: "button", className: "aid-button", disabled: busy, onClick: () => saveNote(item) }, t("saveNote")),
                                  h("button", { type: "button", className: "aid-button", disabled: busy, onClick: () => setEditingId(null) }, t("cancelEdit")),
                                ),
                              )
                            : null,
                          h(
                            "div",
                            { className: "aid-favorite-actions" },
                            isHttpUrl(item.url)
                              ? h("a", { className: "aid-link-button", href: item.url, target: "_blank", rel: "noopener noreferrer" }, t("originalLink"))
                              : h("span", { className: "aid-muted" }, item.url),
                            h(
                              "button",
                              {
                                type: "button",
                                className: "aid-button",
                                disabled: busy,
                                onClick: () => {
                                  setEditingId(item.id);
                                  setDraft(item.note || "");
                                },
                              },
                              item.note ? t("editNote") : t("addNote"),
                            ),
                          ),
                          h(
                            "div",
                            { className: "aid-favorite-sources" },
                            h("span", { className: "aid-card-meta" }, t("sourceReports")),
                            (Array.isArray(item.sources) ? item.sources : []).map((source) => {
                              const key = `${source.date}#${source.version ?? 0}`;
                              const available = reportKeys.has(key);
                              return h(
                                "button",
                                {
                                  key,
                                  type: "button",
                                  className: "aid-favorite-source",
                                  disabled: !available,
                                  title: available ? key : t("sourceUnavailable"),
                                  onClick: () => onSource(source, item.id),
                                },
                                `${source.date} · v${source.version ?? 0}`,
                              );
                            }),
                          ),
                        );
                      }),
                    ),
                  ),
                ),
      );
    }

    function ConfirmRemoveDialog({ item, busy, onCancel, onConfirm, t }) {
      useEffect(() => {
        function closeOnEscape(event) {
          if (event.key === "Escape" && !busy) onCancel();
        }
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
      }, [busy, onCancel]);
      return h(
        "div",
        {
          className: "aid-modal-backdrop",
          onMouseDown: (event) => {
            if (event.target === event.currentTarget && !busy) onCancel();
          },
        },
        h(
          "div",
          { className: "aid-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "aid-remove-title" },
          h("h2", { id: "aid-remove-title", className: "aid-modal-title" }, t("removeTitle")),
          h("p", { className: "aid-modal-copy" }, `「${item.title}」`),
          h("p", { className: "aid-modal-copy" }, t("removeDescription")),
          item.note ? h("p", { className: "aid-modal-warning" }, t("removeNoteWarning")) : null,
          h(
            "div",
            { className: "aid-modal-actions" },
            h("button", { type: "button", className: "aid-button", autoFocus: true, disabled: busy, onClick: onCancel }, t("cancelRemove")),
            h("button", { type: "button", className: "aid-button aid-button-danger", disabled: busy, onClick: onConfirm }, t("confirmRemove")),
          ),
        ),
      );
    }

    function DigestIcon({ size = 16 }) {
      return h(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          fill: "none",
          "aria-hidden": "true",
          focusable: "false",
        },
        h("rect", {
          x: 3,
          y: 5,
          width: 14,
          height: 15,
          rx: 2.5,
          stroke: "currentColor",
          strokeWidth: 1.7,
        }),
        h("path", {
          d: "M6.5 9.5h7M6.5 13h7M6.5 16.5h4.5",
          stroke: "currentColor",
          strokeWidth: 1.7,
          strokeLinecap: "round",
        }),
        h("path", {
          d: "M19 2.75l1.25 2.9L23.15 6.9l-2.9 1.25L19 11.05l-1.25-2.9L14.85 6.9l2.9-1.25L19 2.75Z",
          fill: "currentColor",
        }),
      );
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), "ai-digest: dictionaries");
      ctx.effect(() => installStyles(), "ai-digest: page styles");
      const t = ctx.locale.bind(NS);

      function DigestPage() {
        const [state, setState] = useState({ loading: true, error: "", data: null });
        const [activeView, setActiveView] = useState("report");
        const [selectedKey, setSelectedKey] = useState(null);
        const [calendarOpen, setCalendarOpen] = useState(false);
        const [calendarMonth, setCalendarMonth] = useState(() => dateKeyOf(new Date()).slice(0, 7));
        const [dateFilter, setDateFilter] = useState(null);
        const [historyPage, setHistoryPage] = useState(0);
        const [reportBodies, setReportBodies] = useState({});
        const [reportItemMap, setReportItemMap] = useState({});
        const [reportLoadingKey, setReportLoadingKey] = useState(null);
        const [reportError, setReportError] = useState({ key: "", message: "" });
        const [favorites, setFavorites] = useState({ loading: true, error: "", items: [] });
        const [busyOperation, setBusyOperation] = useState(null);
        const [pendingRemove, setPendingRemove] = useState(null);
        const [pendingAnchor, setPendingAnchor] = useState(null);
        const datePickerRef = useRef(null);

        async function loadFavorites() {
          setFavorites((prev) => ({ ...prev, loading: true, error: "" }));
          try {
            const value = await favoriteRequest("list");
            setFavorites({ loading: false, error: "", items: Array.isArray(value.items) ? value.items : [] });
          } catch (err) {
            setFavorites((prev) => ({
              ...prev,
              loading: false,
              error: String(err?.message ?? err),
            }));
          }
        }

        async function load() {
          setState((prev) => ({ ...prev, loading: true, error: "" }));
          loadFavorites();
          try {
            const response = await fetch("api/ai-daily-digest/overview", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: "{}",
            });
            let body = null;
            try {
              body = await response.json();
            } catch {
              body = null;
            }
            if (!response.ok || !body || body.ok !== true) {
              throw new Error(body?.error?.message || `HTTP ${response.status}`);
            }
            const value = body.value;
            const first = Array.isArray(value.reports) ? value.reports[0] : null;
            setSelectedKey(null);
            setDateFilter(null);
            setHistoryPage(0);
            setCalendarOpen(false);
            setReportBodies(first?.report ? { [reportCacheKey(first)]: first.report } : {});
            setReportItemMap({});
            setReportLoadingKey(null);
            setReportError({ key: "", message: "" });
            setPendingAnchor(null);
            setState({ loading: false, error: "", data: value });
          } catch (err) {
            setState((prev) => ({
              ...prev,
              loading: false,
              error: String(err?.message ?? err),
            }));
          }
        }

        async function loadReport(report) {
          if (!report) return;
          const key = reportCacheKey(report);
          if (reportBodies[key] !== undefined || reportLoadingKey === key) return;
          setReportLoadingKey(key);
          setReportError({ key: "", message: "" });
          try {
            const response = await fetch("api/ai-daily-digest/report", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ date: report.date, version: report.version ?? 0 }),
            });
            let body = null;
            try {
              body = await response.json();
            } catch {
              body = null;
            }
            if (!response.ok || !body || body.ok !== true) {
              throw new Error(body?.error?.message || "HTTP " + response.status);
            }
            setReportBodies((prev) => ({ ...prev, [key]: body.value.report }));
            setReportItemMap((prev) => ({ ...prev, [key]: Array.isArray(body.value.items) ? body.value.items : [] }));
          } catch (err) {
            setReportError({ key, message: String(err?.message ?? err) });
          } finally {
            setReportLoadingKey((prev) => (prev === key ? null : prev));
          }
        }

        function selectReport(report) {
          if (!report) return;
          const key = reportCacheKey(report);
          setActiveView("report");
          setSelectedKey(key);
          if (reportBodies[key] === undefined) loadReport(report);
        }

        function upsertFavorite(record) {
          setFavorites((prev) => ({
            ...prev,
            items: prev.items.some((item) => item.id === record.id)
              ? prev.items.map((item) => (item.id === record.id ? record : item))
              : [...prev.items, record],
          }));
        }

        async function toggleFavorite(item, favorited) {
          if (favorited) {
            const record = favorites.items.find((entry) => entry.id === item.id);
            setPendingRemove({ ...item, note: record?.note || "" });
            return;
          }
          if (!selected) return;
          setBusyOperation({ action: "add", id: item.id });
          setFavorites((prev) => ({ ...prev, error: "" }));
          try {
            const value = await favoriteRequest("add", {
              date: selected.date,
              version: selected.version ?? 0,
              id: item.id,
            });
            upsertFavorite(value.favorite);
          } catch (err) {
            setFavorites((prev) => ({ ...prev, error: String(err?.message ?? err) }));
          } finally {
            setBusyOperation(null);
          }
        }

        function requestFavoriteRemove(item) {
          setPendingRemove(item);
        }

        async function confirmFavoriteRemove() {
          if (!pendingRemove) return;
          const id = pendingRemove.id;
          setBusyOperation({ action: "remove", id });
          setFavorites((prev) => ({ ...prev, error: "" }));
          try {
            await favoriteRequest("remove", { id });
            setFavorites((prev) => ({ ...prev, items: prev.items.filter((item) => item.id !== id) }));
            setPendingRemove(null);
          } catch (err) {
            setFavorites((prev) => ({ ...prev, error: String(err?.message ?? err) }));
            setPendingRemove(null);
          } finally {
            setBusyOperation(null);
          }
        }

        async function saveFavoriteNote(id, note) {
          setBusyOperation({ action: "note", id });
          setFavorites((prev) => ({ ...prev, error: "" }));
          try {
            const value = await favoriteRequest("note", { id, note });
            upsertFavorite(value.favorite);
            return true;
          } catch (err) {
            setFavorites((prev) => ({ ...prev, error: String(err?.message ?? err) }));
            return false;
          } finally {
            setBusyOperation(null);
          }
        }

        function openFavoriteSource(source, itemId) {
          const report = reports.find((entry) => reportCacheKey(entry) === `${source.date}#${source.version ?? 0}`);
          if (!report) return;
          selectReport(report);
          setPendingAnchor({ key: reportCacheKey(report), itemId });
        }

        useEffect(() => {
          load();
        }, []);

        useEffect(() => {
          if (!calendarOpen) return undefined;
          function closeOnOutsideClick(event) {
            if (
              datePickerRef.current &&
              event.target instanceof Node &&
              !datePickerRef.current.contains(event.target)
            ) {
              setCalendarOpen(false);
            }
          }
          function closeOnEscape(event) {
            if (event.key === "Escape") setCalendarOpen(false);
          }
          window.addEventListener("mousedown", closeOnOutsideClick);
          window.addEventListener("keydown", closeOnEscape);
          return () => {
            window.removeEventListener("mousedown", closeOnOutsideClick);
            window.removeEventListener("keydown", closeOnEscape);
          };
        }, [calendarOpen]);

        const data = state.data;
        const reports = Array.isArray(data?.reports) ? data.reports : [];
        const latest = reports[0] || null;
        const filteredReports = dateFilter
          ? reports.filter((report) => report.date === dateFilter)
          : reports;
        const historyPageCount = Math.max(1, Math.ceil(filteredReports.length / HISTORY_PAGE));
        const safeHistoryPage = Math.min(historyPage, historyPageCount - 1);
        const selected = reports.find((report) => reportCacheKey(report) === selectedKey) || latest;
        const selectedBody = selected ? reportBodies[reportCacheKey(selected)] : undefined;
        const selectedReportLoading = selected ? reportLoadingKey === reportCacheKey(selected) : false;
        const selectedReportError =
          selected && reportError.key === reportCacheKey(selected) ? reportError.message : "";
        const selectedItems = selected
          ? reportItemMap[reportCacheKey(selected)] || selected.items || []
          : [];
        const favoriteIds = new Set(favorites.items.map((item) => item.id));
        if (favorites.loading || favorites.error) {
          for (const report of reports) {
            for (const item of Array.isArray(report.items) ? report.items : []) {
              if (item.favorited) favoriteIds.add(item.id);
            }
          }
        }
        const reportKeys = new Set(reports.map((report) => reportCacheKey(report)));
        const todayKey = dateKeyOf(new Date());
        const reportDateSet = new Set(reports.map((report) => report.date));

        useEffect(() => {
          if (!pendingAnchor || activeView !== "report" || !selected || selectedBody === undefined) return;
          if (pendingAnchor.key !== reportCacheKey(selected)) return;
          const element = document.getElementById(`aid-favorite-${pendingAnchor.itemId}`);
          if (element) element.scrollIntoView({ block: "center", behavior: "smooth" });
          setPendingAnchor(null);
        }, [activeView, selectedBody, pendingAnchor, selectedKey]);

        function toggleCalendar() {
          if (calendarOpen) {
            setCalendarOpen(false);
            return;
          }
          const anchor = (selected && selected.date) || todayKey;
          setCalendarMonth(anchor.slice(0, 7));
          setCalendarOpen(true);
        }

        function shiftCalendarMonth(delta) {
          const [year, month] = calendarMonth.split("-").map(Number);
          const next = new Date(year, month - 1 + delta, 1);
          setCalendarMonth(`${next.getFullYear()}-${pad2(next.getMonth() + 1)}`);
        }

        function chooseDay(key) {
          if (!reportDateSet.has(key)) return;
          const report = reports.find((item) => item.date === key);
          if (!report) return;
          setDateFilter(key);
          setHistoryPage(0);
          selectReport(report);
          setCalendarOpen(false);
        }

        function chooseLatest() {
          setDateFilter(null);
          setHistoryPage(0);
          if (!latest) return;
          selectReport(latest);
          setCalendarOpen(false);
        }

        const interests = data?.interests || {};
        const longTerm = interests.longTerm || {};
        const temporary = interests.temporary || {};
        const activeTemp = Array.isArray(temporary.active) ? temporary.active : [];
        const expiredTemp = Array.isArray(temporary.expired) ? temporary.expired : [];
        const longTermProjects = Array.isArray(longTerm.projects) ? longTerm.projects : [];
        const excludes = Array.isArray(longTerm.excludes) ? longTerm.excludes : [];
        const longTermTopics = Array.isArray(longTerm.topics) ? longTerm.topics : [];
        const nextRun = data?.runtime?.nextRun || null;
        const runtime = data?.runtime || {};
        const settings = data?.settings || {};
        const scheduled = settings.schedule || {};
        const outcome = runtime.lastRunOutcome;
        const statusKey = runtime.running
          ? "statusRunning"
          : outcome === "failed"
            ? "statusFailed"
            : outcome === "partial"
              ? "statusPartial"
              : outcome === "success"
                ? "statusSuccess"
                : runtime.lastAutoRunError
                  ? "statusError"
                  : runtime.lastFinished
                    ? "statusNormal"
                    : "statusIdle";

        function chipList(items, emptyKey, expired = false) {
          const list = Array.isArray(items) ? items.filter(Boolean) : [];
          if (!list.length) return h("p", { className: "aid-muted" }, t(emptyKey));
          return h(
            "div",
            { className: "aid-chips" },
            list.map((item, index) => {
              const text = textOf(item);
              if (!text) return null;
              const weight =
                item && typeof item === "object" && Number.isFinite(Number(item.weight))
                  ? Number(item.weight)
                  : null;
              return h(
                "span",
                {
                  key: `${index}-${text}`,
                  className: expired ? "aid-chip aid-chip-expired" : "aid-chip",
                  title: weight ? `${t("weight")} ${weight}` : undefined,
                },
                text,
              );
            }),
          );
        }

        const header = h(
          "div",
          { className: "aid-header" },
          h(
            "div",
            { className: "aid-title-wrap" },
            h(
              "h1",
              { className: "aid-title" },
              h(DigestIcon, { size: 20 }),
              t("title"),
            ),
          ),
          h(
            "div",
            { className: "aid-header-actions" },
            h(
              "button",
              {
                type: "button",
                className: "aid-button",
                onClick: load,
                disabled: state.loading,
              },
              state.loading ? t("refreshing") : t("refresh"),
            ),
          ),
        );

        let body;
        if (!data && state.loading) {
          body = h("div", { className: "aid-state" }, h("p", { className: "aid-state-title" }, t("loading")));
        } else if (!data && state.error) {
          body = h(
            "div",
            { className: "aid-state" },
            h("p", { className: "aid-state-title" }, t("loadError")),
            h("p", { className: "aid-muted" }, state.error),
            h("button", { type: "button", className: "aid-button", onClick: load }, t("retry")),
          );
        } else if (!data) {
          body = h("div", { className: "aid-state" }, h("p", { className: "aid-state-title" }, t("emptyReports")));
        } else if (!data.configured) {
          body = h(
            "div",
            { className: "aid-state" },
            h("p", { className: "aid-state-title" }, t("notConfigured")),
          );
        } else {
          const tracked = longTermProjects.length;
          const settingsChips = [
            `${t("settingsSchedule")} ${scheduled.enabled ? String(scheduled.time || "").slice(0, 5) : t("off")}`,
            `${t("settingsCounts")} ${settings.newsMin}–${settings.newsMax}`,
            `${t("settingsBackfills")} ${settings.maxBackfills} ${t("times")}`,
            `${t("settingsDedupe")} ${settings.dedupeDays} ${t("days")}`,
          ];
          const voiceText =
            settings.evaluationVoice?.mode === "custom"
              ? settings.evaluationVoice.text
                ? `${t("customVoice")} · ${settings.evaluationVoice.text}`
                : t("customVoice")
              : t("inheritVoice");

          const kpis = [
            {
              key: "nextRun",
              label: t("nextRun"),
              value: nextRun ? nextRun.time : t("off"),
              hint: nextRun
                ? `${nextRun.dayOffset === 0 ? t("today") : t("tomorrow")} · ${nextRun.timeZone}`
                : "",
            },
            {
              key: "latest",
              label: t("latestReport"),
              value: latest ? latest.date : "—",
              hint: latest?.generatedAt
                ? `${t("generatedAt")} ${formatDateTime(latest.generatedAt)}`
                : t("emptyReports"),
            },
            {
              key: "articles",
              label: t("articles"),
              value: `${latest && latest.newsCount !== null && latest.newsCount !== undefined ? latest.newsCount : "—"} ${t("unitArticles")}`,
              hint: `${t("target")} ${settings.newsMin}–${settings.newsMax} ${t("unitArticles")}`,
            },
            {
              key: "projects",
              label: t("projects"),
              value: `${latest && latest.projectCount !== null && latest.projectCount !== undefined ? latest.projectCount : "—"} ${t("unitProjects")}`,
              hint: `${t("tracked")} ${tracked} ${t("unitProjects")}`,
            },
            {
              key: "chars",
              label: t("chars"),
              value: latest ? formatNumber(latest.chars) : "—",
              hint: `${t("maxChars")} ${formatNumber(settings.maxChars)}`,
            },
            {
              key: "status",
              label: t("status"),
              value: t(statusKey),
              hint: runtime.lastAutoRunDate
                ? `${t("previousAutoRun")} ${runtime.lastAutoRunDate}`
                : "",
            },
          ];

          const alerts = [];
          if (state.error) {
            alerts.push(
              h("div", { key: "refresh-error", className: "aid-alert" }, `${t("loadError")}：${state.error}`),
            );
          }
          if (runtime.lastRunOutcome === "partial") {
            const warnings = Array.isArray(runtime.lastFinished?.warnings)
              ? runtime.lastFinished.warnings
              : [];
            alerts.push(
              h(
                "div",
                { key: "run-partial", className: "aid-alert aid-alert-warn" },
                `${t("statusPartial")}：${warnings.join("；") || "—"}`,
              ),
            );
          } else if (runtime.lastRunOutcome === "failed") {
            const failure = runtime.lastAutoFailure;
            const reason = failure?.message || runtime.lastAutoRunError || "";
            const retry = failure
              ? `${t("autoRetry")}：${failure.retryable ? t("retryable") : t("notRetryable")}`
              : "";
            alerts.push(
              h(
                "div",
                { key: "run-failed", className: "aid-alert" },
                `${t("failureReason")}：${reason}`,
                retry ? h("br") : null,
                retry,
              ),
            );
          } else if (runtime.lastAutoRunError) {
            alerts.push(
              h(
                "div",
                { key: "run-error", className: "aid-alert" },
                `${t("lastError")}：${runtime.lastAutoRunError}`,
              ),
            );
          }

          const reportCard = h(
            "div",
            { className: "aid-card" },
            h(
              "div",
              { className: "aid-card-head" },
              h(
                "h2",
                { className: "aid-card-title" },
                h(DigestIcon, { size: 16 }),
                !latest || (selected && reportCacheKey(selected) === reportCacheKey(latest))
                  ? t("latestReportTitle")
                  : t("historyReportTitle"),
              ),
              h(
                "span",
                { className: "aid-card-meta" },
                selected ? `${selected.date} · v${selected.version ?? 0}` : "",
              ),
            ),
            selectedBody !== undefined
              ? h(
                  "div",
                  { className: "aid-report" },
                  renderReportLines(selectedBody, {
                    items: selectedItems,
                    favoriteIds,
                    busyOperation,
                    onToggle: toggleFavorite,
                    t,
                  }),
                )
              : selected
                ? selectedReportLoading
                  ? h("p", { className: "aid-muted aid-report-loading" }, t("reportLoading"))
                  : selectedReportError
                    ? h(
                        "div",
                        { className: "aid-report-error" },
                        h("p", { className: "aid-muted" }, `${t("reportError")}：${selectedReportError}`),
                        h(
                          "button",
                          {
                            type: "button",
                            className: "aid-button",
                            onClick: () => loadReport(selected),
                          },
                          t("retry"),
                        ),
                      )
                    : h("p", { className: "aid-muted aid-report-loading" }, t("reportLoading"))
                : h("p", { className: "aid-muted" }, t("emptyReports")),
          );

          const preferenceSections = [
            h("div", { key: "topics" },
              h("p", { className: "aid-section-label aid-first" }, t("longTermTopics")),
              chipList(longTermTopics, "noTopics"),
            ),
            h("div", { key: "temp" },
              h("p", { className: "aid-section-label" }, t("temporaryTopics")),
              chipList(activeTemp, "noTemp"),
              expiredTemp.length
                ? h(
                    "div",
                    { className: "aid-chips", style: { marginTop: "6px" } },
                    h("span", { className: "aid-muted" }, `${t("expiredTemporaryTopics")}：`),
                    chipList(expiredTemp, "noTemp", true),
                  )
                : null,
            ),
            h("div", { key: "projects" },
              h("p", { className: "aid-section-label" }, t("trackedProjects")),
              chipList(longTermProjects, "noProjects"),
            ),
            excludes.length
              ? h("div", { key: "excludes" },
                  h("p", { className: "aid-section-label" }, t("excludes")),
                  chipList(excludes, "noExcludes"),
                )
              : null,
            h("div", { key: "voice" },
              h("p", { className: "aid-section-label" }, t("voice")),
              h("p", { className: "aid-muted" }, voiceText),
            ),
            h("div", { key: "divider", className: "aid-divider" }),
            h("div", { key: "settings" },
              h("p", { className: "aid-section-label aid-first" }, t("settings")),
              h(
                "div",
                { className: "aid-chips" },
                settingsChips.map((label, index) =>
                  h("span", { key: `${index}-${label}`, className: "aid-chip" }, label),
                ),
              ),
            ),
          ];

          const preferenceCard = h(
            "div",
            { className: "aid-card" },
            h("div", { className: "aid-card-head" },
              h("h2", { className: "aid-card-title" }, t("preferences")),
            ),
            preferenceSections,
          );

          const [calYear, calMonth] = calendarMonth.split("-").map(Number);
          const calFirstWeekday = new Date(calYear, calMonth - 1, 1).getDay();
          const calDayCount = new Date(calYear, calMonth, 0).getDate();
          const calendarCells = [
            ...Array.from({ length: calFirstWeekday }, () => null),
            ...Array.from(
              { length: calDayCount },
              (_, index) => `${calYear}-${pad2(calMonth)}-${pad2(index + 1)}`,
            ),
          ];
          while (calendarCells.length % 7 !== 0) calendarCells.push(null);
          const calendarTitle = monthDisplay(calYear, calMonth);
          const visibleReports = filteredReports.slice(
            safeHistoryPage * HISTORY_PAGE,
            safeHistoryPage * HISTORY_PAGE + HISTORY_PAGE,
          );
          const historyCards = visibleReports.map((report) =>
            h(
              "button",
              {
                key: reportCacheKey(report),
                type: "button",
                className: "aid-history-card",
                "aria-pressed": selected && reportCacheKey(report) === reportCacheKey(selected),
                onClick: () => selectReport(report),
              },
              h(
                "span",
                { className: "aid-history-date" },
                report.date,
                h("span", { className: "aid-history-version" }, `v${report.version ?? 0}`),
              ),
              h(
                "span",
                { className: "aid-history-meta" },
                `${report.newsCount ?? "—"} ${t("unitArticles")} · ${report.projectCount ?? "—"} ${t("unitProjects")} · ${formatNumber(report.chars)} ${t("unitChars")}`,
              ),
              selected && reportCacheKey(report) === reportCacheKey(selected)
                ? h("span", { className: "aid-history-selected" }, t("viewing"))
                : null,
            ),
          );

          const historyCard = h(
            "div",
            { className: "aid-card" },
            h(
              "div",
              { className: "aid-card-head" },
              h("h2", { className: "aid-card-title" }, t("history")),
              h("span", { className: "aid-card-meta" }, `${filteredReports.length} ${t("reportUnit")}`),
            ),
            reports.length
              ? h(
                  "div",
                  { className: "aid-history-toolbar" },
                  h(
                    "div",
                    { className: "aid-datepicker", ref: datePickerRef },
                    h(
                      "button",
                      {
                        type: "button",
                        className: "aid-date-range",
                        "aria-haspopup": "dialog",
                        "aria-expanded": calendarOpen,
                        "aria-label": dateFilter ? `${t("pickDate")} ${dateFilter}` : t("pickDate"),
                        onClick: toggleCalendar,
                      },
                      dateFilter || t("pickDate"),
                      h("span", { className: "aid-date-range-caret", "aria-hidden": "true" }, "▾"),
                    ),
                    calendarOpen
                      ? h(
                          "div",
                          {
                            className: "aid-datepicker-popover",
                            role: "dialog",
                            "aria-label": t("pickDate"),
                          },
                          h(
                            "div",
                            { className: "aid-cal-head" },
                            h(
                              "button",
                              {
                                type: "button",
                                className: "aid-cal-nav",
                                "aria-label": t("calendarPrev"),
                                onClick: () => shiftCalendarMonth(-1),
                              },
                              "‹",
                            ),
                            h("span", { className: "aid-cal-title" }, calendarTitle),
                            h(
                              "button",
                              {
                                type: "button",
                                className: "aid-cal-nav",
                                "aria-label": t("calendarNext"),
                                onClick: () => shiftCalendarMonth(1),
                              },
                              "›",
                            ),
                          ),
                          h(
                            "div",
                            { className: "aid-cal-weekdays" },
                            WEEKDAYS.map((label, index) =>
                              h(
                                "span",
                                { key: `weekday-${index}`, className: "aid-cal-weekday" },
                                label,
                              ),
                            ),
                          ),
                          h(
                            "div",
                            { className: "aid-cal-days" },
                            calendarCells.map((key, index) => {
                              if (!key) {
                                return h("span", {
                                  key: `empty-${index}`,
                                  className: "aid-cal-empty",
                                });
                              }
                              const hasReport = reportDateSet.has(key);
                              const isSelected = Boolean(selected && selected.date === key);
                              const classes = ["aid-cal-day"];
                              if (isSelected) classes.push("is-selected");
                              if (key === todayKey) classes.push("is-today");
                              if (hasReport) classes.push("has-report");
                              return h(
                                "button",
                                {
                                  key,
                                  type: "button",
                                  className: classes.join(" "),
                                  disabled: !hasReport || key > todayKey,
                                  "aria-label": key,
                                  "aria-pressed": isSelected,
                                  onClick: () => chooseDay(key),
                                },
                                String(Number(key.slice(-2))),
                              );
                            }),
                          ),
                          h(
                            "div",
                            { className: "aid-cal-footer" },
                            h(
                              "span",
                              { className: "aid-cal-legend" },
                              h("span", {
                                className: "aid-cal-legend-dot is-available",
                                "aria-hidden": "true",
                              }),
                              t("legendAvailable"),
                            ),
                            h(
                              "span",
                              { className: "aid-cal-legend" },
                              h("span", {
                                className: "aid-cal-legend-dot is-unavailable",
                                "aria-hidden": "true",
                              }),
                              t("legendUnavailable"),
                            ),
                          ),
                        )
                      : null,
                  ),
                  h(
                    "button",
                    {
                      type: "button",
                      className: "aid-date-shortcut",
                      onClick: chooseLatest,
                    },
                    dateFilter ? t("clearFilter") : t("latestShortcut"),
                  ),
                  historyPageCount > 1
                    ? h(
                        "div",
                        { className: "aid-history-pager" },
                        h(
                          "button",
                          {
                            type: "button",
                            className: "aid-pager-button",
                            "aria-label": t("historyPrev"),
                            disabled: safeHistoryPage === 0,
                            onClick: () => setHistoryPage(Math.max(0, safeHistoryPage - 1)),
                          },
                          "‹",
                        ),
                        h(
                          "span",
                          { className: "aid-pager-count" },
                          `${safeHistoryPage + 1} / ${historyPageCount}`,
                        ),
                        h(
                          "button",
                          {
                            type: "button",
                            className: "aid-pager-button",
                            "aria-label": t("historyNext"),
                            disabled: safeHistoryPage >= historyPageCount - 1,
                            onClick: () =>
                              setHistoryPage(Math.min(historyPageCount - 1, safeHistoryPage + 1)),
                          },
                          "›",
                        ),
                      )
                    : null,
                )
              : null,
            reports.length
              ? h("div", { className: "aid-history-list" }, historyCards)
              : h("p", { className: "aid-muted" }, t("noReports")),
          );

          body = [
            ...alerts,
            h("div", { key: "history", className: "aid-history" }, historyCard),
            h(
              "div",
              { key: "kpis", className: "aid-kpi-grid" },
              kpis.map((kpi) =>
                h(
                  "div",
                  { key: kpi.key, className: "aid-card aid-kpi" },
                  h("div", { className: "aid-kpi-label" }, kpi.label),
                  h("div", { className: "aid-kpi-value" }, kpi.value),
                  h("div", { className: "aid-kpi-hint" }, kpi.hint),
                ),
              ),
            ),
            h(
              "div",
              { key: "main", className: "aid-main-grid" },
              reportCard,
              preferenceCard,
            ),
          ];
        }

        const viewTabs = data?.configured
          ? h(
              "div",
              { className: "aid-view-tabs", role: "tablist", "aria-label": t("title") },
              ["report", "favorites"].map((view) =>
                h(
                  "button",
                  {
                    key: view,
                    type: "button",
                    role: "tab",
                    "aria-selected": activeView === view,
                    className: "aid-view-tab",
                    onClick: () => setActiveView(view),
                  },
                  t(view === "report" ? "reportView" : "favoritesView"),
                ),
              ),
            )
          : null;

        return h(
          "div",
          { className: "aid-page" },
          h(
            "div",
            { className: "aid-content" },
            header,
            viewTabs,
            favorites.error && data?.configured
              ? h("div", { className: "aid-alert", role: "alert" }, `${t("favoriteOperationFailed")}：${favorites.error}`)
              : null,
            activeView === "favorites" && data?.configured
              ? h(FavoritesView, {
                  items: favorites.items,
                  loading: favorites.loading,
                  busyOperation,
                  reportKeys,
                  onRemove: requestFavoriteRemove,
                  onNote: saveFavoriteNote,
                  onSource: openFavoriteSource,
                  t,
                })
              : body,
          ),
          pendingRemove
            ? h(ConfirmRemoveDialog, {
                item: pendingRemove,
                busy: busyOperation?.id === pendingRemove.id,
                onCancel: () => setPendingRemove(null),
                onConfirm: confirmFavoriteRemove,
                t,
              })
            : null,
        );
      }

      if (typeof ctx.inject === "function") {
        ctx.inject(["configForms"], (scope) => {
          const configForms = scope.configForms;
          if (
            !configForms ||
            typeof configForms.get !== "function" ||
            typeof configForms.whileServed !== "function"
          ) {
            return;
          }
          const form = configForms.get(name);

          function CompactionSettingsCard() {
            const [snapshot, setSnapshot] = useState(() => form.getSnapshot());
            const [busy, setBusy] = useState(false);
            const [error, setError] = useState("");
            useEffect(() => form.subscribe(() => setSnapshot(form.getSnapshot())), []);

            const status = snapshot?.status ?? "loading";
            const enabled = snapshot?.value?.compactBeforeRun === true;
            const writable = snapshot?.writable === true;
            const unavailable = status !== "ready";
            const disabled = unavailable || !writable || busy;

            async function toggle() {
              if (disabled) return;
              setBusy(true);
              setError("");
              try {
                const accepted = await form.set("compactBeforeRun", !enabled);
                if (!accepted) setError(t("configCompactionSaveFailed"));
              } catch {
                setError(t("configCompactionSaveFailed"));
              } finally {
                setBusy(false);
              }
            }

            const note = unavailable
              ? t(status === "unavailable" ? "configCompactionUnavailable" : "configCompactionLoading")
              : !writable
                ? t("configCompactionReadOnly")
                : busy
                  ? t("configCompactionSaving")
                  : t("configCompactionNote");

            return h(
              "div",
              { className: "aid-config" },
              h(
                "button",
                {
                  type: "button",
                  role: "switch",
                  "aria-checked": enabled,
                  className: "aid-config-card",
                  disabled,
                  onClick: toggle,
                },
                h(
                  "span",
                  { className: "aid-config-copy" },
                  h("span", { className: "aid-config-title" }, t("configCompactionTitle")),
                  h("span", { className: "aid-config-desc" }, t("configCompactionDesc")),
                ),
                h(
                  "span",
                  {
                    className: "aid-switch" + (enabled ? " is-on" : ""),
                    "aria-hidden": "true",
                  },
                  h("span", { className: "aid-switch-knob" }),
                ),
              ),
              h(
                "p",
                { className: "aid-config-note", role: error ? "alert" : undefined },
                error || note,
              ),
            );
          }

          scope.effect(
            () =>
              configForms.whileServed([name], () =>
                scope.slots.inject("plugins.bundle.config", () =>
                  scope.slots.register(
                    { name: "plugins.bundle.config", key: name, locale: NS },
                    CompactionSettingsCard,
                  ),
                ),
              ),
            "ai-digest: plugin settings",
          );
        });
      }

      ctx.slots.inject("main", () =>
        ctx.slots.register(
          {
            name: "main",
            key: PANEL_ID,
            locale: NS,
          },
          DigestPage,
        ),
      );

      ctx.slots.inject("sidebar.panellist", () =>
        ctx.slots.register(
          {
            name: "sidebar.panellist",
            id: PANEL_ID,
            order: 2,
            label: () => t("nav"),
            locale: NS,
          },
          DigestIcon,
        ),
      );
    }

    exports.name = name;
    exports.inject = inject;
    exports.apply = apply;
    return module.exports;
  },
});
