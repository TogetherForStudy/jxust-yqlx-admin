import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bot,
  GraduationCap,
  ImageOff,
  LayoutGrid,
  Moon,
  Radio,
  Search,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { classifyModals, scheduleCacheRate } from "./telemetry-metrics";
import { getTelemetryStats } from "@/api/stats";
import { Button } from "@/components/ui/button";
import type {
  TelemetryNamedCount,
  TelemetryStatsResponse,
} from "@/types/api";

const DAY_OPTIONS = [
  { value: 1, label: "今天" },
  { value: 7, label: "近 7 天" },
  { value: 14, label: "近 14 天" },
  { value: 30, label: "近 30 天" },
] as const;

const HOME_CARD_LABELS: Record<string, string> = {
  TodayCourse: "今日课程",
  NotificationCard: "信息海洋",
  MealCard: "今天吃什么",
  StudyTaskCard: "学习清单",
  PomodoroCard: "番茄钟",
  CountdownCard: "倒数日",
};

const DISCOVER_LINK_LABELS: Record<string, string> = {
  "discover.graduationPaper": "毕业论文",
  "discover.baoyan": "保研",
  "discover.aboutUs": "了解我们",
  "discover.jwxt": "教务指南",
};

const GPA_ACTION_LABELS: Record<string, string> = {
  reverse_calc: "反向计算",
  graduate_calc: "保研均分",
  add_course: "添加课程",
  backup_open: "备份恢复",
  rules_open: "规则说明",
};

const SCHEDULE_ACTION_LABELS: Record<string, string> = {
  cache_hit: "缓存命中（旧版）",
  memory_hit: "内存命中",
  disk_hit: "本地缓存命中",
  version_hit: "版本校验命中",
  offline_fallback: "离线回退",
  network_sync: "全量网络同步",
  week_switch: "切换周次",
  semester_switch: "切换学期",
  weekend_toggle: "周末显隐切换",
  not_current_week_toggle: "非本周显隐切换",
};

const REVIEW_SCOPE_LABELS: Record<string, string> = {
  all: "全量刷题",
  group: "分组刷题",
  mock: "随机抽测",
  wrongbook: "错题本",
  sessionWrong: "本轮错题复盘",
};

const REVIEW_SETTING_LABELS: Record<string, string> = {
  instantJudge: "点击即判",
  autoNextOnCorrect: "答对自动翻页",
  tapCorrectToNext: "点正确项翻页",
  autoRemoveWrong: "错题自动移出",
  studyMaskMode: "学习默认默背",
  subSingleMode: "复合题逐题",
};

const SEARCH_MODULE_LABELS: Record<string, string> = {
  material: "资料库",
  failrate: "挂科率",
  teacher: "寻师",
  audit: "蹭课",
  class: "查班",
};

const IMAGE_SOURCE_LABELS: Record<string, string> = {
  local_signed: "本地签名图",
  upyun: "又拍云",
  unknown: "未知来源",
};

const IMAGE_STAGE_LABELS: Record<string, string> = {
  sign: "签发失败",
  download: "下载失败",
  render: "渲染失败",
};

const IMAGE_PAGE_LABELS: Record<string, string> = {
  calendar: "校历",
  map: "地图",
  achieveprint: "成绩打印",
  graduation: "毕业条件",
  notifications: "通知正文",
  "final-review": "期末刷题",
  organization: "校园组织",
  other: "其他页面",
};

const ERROR_TYPE_LABELS: Record<string, string> = {
  network: "网络请求失败",
  timeout: "请求超时",
  http_5xx: "服务端 5xx",
  http_4xx: "客户端 4xx",
};

function formatDuration(sec: number) {
  if (!sec || sec <= 0) return "0s";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

export function TelemetryStatsPanel() {
  const [days, setDays] = useState<number>(7);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["telemetry", "stats", days],
    queryFn: () => getTelemetryStats(days),
  });

  return (
    <section aria-label="零隐私遥测" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Radio className="size-4 text-sky-500" />
            零隐私遥测
          </h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
            匿名聚合 · 不含账号与输入原文
          </span>
          {data && (
            <span className="text-xs text-muted-foreground tabular-nums">
              共 {data.total_events.toLocaleString()} 条事件
            </span>
          )}
        </div>

        <div className="inline-flex items-center rounded-lg border bg-background p-0.5 text-xs">
          {DAY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDays(opt.value)}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                days === opt.value
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <p className="text-xs text-muted-foreground">加载中…</p>
      ) : isError || !data ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          遥测统计加载失败
          <Button variant="link" size="sm" onClick={() => refetch()}>
            重试
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <ThemeAndTrendCard data={data} />
          <ReviewQualityCard data={data} />
          <SearchQualityCard data={data} />
          <HomeAndFunnelCard data={data} />
          <ToolsInteractionCard data={data} />
          <FaultsAndMCPCard data={data} />
        </div>
      )}
    </section>
  );
}

function ThemeAndTrendCard({ data }: { data: TelemetryStatsResponse }) {
  const light = data.theme_distribution.find((i) => i.key === "light")?.count ?? 0;
  const dark = data.theme_distribution.find((i) => i.key === "dark")?.count ?? 0;
  const themeTotal = light + dark;
  const darkPct = themeTotal > 0 ? Math.round((dark / themeTotal) * 1000) / 10 : 0;
  const lightPct = themeTotal > 0 ? Math.round((light / themeTotal) * 1000) / 10 : 0;
  const peak = Math.max(1, ...data.daily_trend.map((d) => d.count));

  return (
    <div className="flex min-w-0 flex-col rounded-lg border">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <Moon className="size-4 text-indigo-500" />
          深浅色主题与每日事件量
        </h3>
        <span className="text-xs text-muted-foreground">近 {data.days} 天</span>
      </div>

      <div className="space-y-3 p-3 text-xs tabular-nums">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="flex items-center gap-1">
              <Sun className="size-3.5 text-amber-500" />
              浅色 {light} ({lightPct}%)
            </span>
            <span className="flex items-center gap-1">
              <Moon className="size-3.5 text-indigo-500" />
              深色 {dark} ({darkPct}%)
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
            {themeTotal > 0 && (
              <>
                <div className="h-full bg-amber-400" style={{ width: `${lightPct}%` }} />
                <div className="h-full bg-indigo-500" style={{ width: `${darkPct}%` }} />
              </>
            )}
          </div>
        </div>

        <ul className="scrollbar-hidden max-h-48 overflow-y-auto pt-1">
          {data.daily_trend.map(({ date, count }, index) => (
            <li key={date} className="flex h-6 items-center gap-2.5">
              <time dateTime={date} title={date} className="w-11 shrink-0 text-muted-foreground">
                {index === 0 ? "今天" : date.slice(5)}
              </time>
              <div className="h-1.5 flex-1 rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-sky-500"
                  style={{ width: `${(count / peak) * 100}%` }}
                />
              </div>
              <span className="min-w-12 text-right font-medium">{count}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ReviewQualityCard({ data }: { data: TelemetryStatsResponse }) {
  const rq = data.review_quality;
  return (
    <div className="flex min-w-0 flex-col rounded-lg border">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <GraduationCap className="size-4 text-violet-500" />
          期末刷题质量
        </h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          考试 {rq.practice_sessions} · 学习 {rq.study_sessions}
        </span>
      </div>

      <div className="scrollbar-hidden max-h-72 space-y-3 overflow-y-auto p-3 text-xs tabular-nums">
        <div className="grid grid-cols-4 gap-2 text-center">
          <StatChip label="会话数" value={String(rq.sessions)} />
          <StatChip label="正确率" value={`${rq.accuracy_rate}%`} accent="text-emerald-600 dark:text-emerald-400" />
          <StatChip label="完卷率" value={`${rq.completion_rate}%`} accent="text-sky-600 dark:text-sky-400" />
          <StatChip label="均耗时" value={formatDuration(rq.avg_duration_sec)} />
        </div>

        {rq.scope_breakdown.length > 0 && (
          <div className="space-y-1">
            <p className="font-medium text-muted-foreground">刷题模式</p>
            <div className="flex flex-wrap gap-1.5">
              {rq.scope_breakdown.map((item) => (
                <span key={item.key} className="rounded-md bg-muted px-2 py-0.5">
                  {REVIEW_SCOPE_LABELS[item.key] ?? item.key} {item.count}
                </span>
              ))}
            </div>
          </div>
        )}

        {rq.settings.some((s) => s.total > 0) && (
          <div className="space-y-1">
            <p className="font-medium text-muted-foreground">刷题偏好开启率</p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              {rq.settings.map((s) => (
                <div key={s.key} className="flex items-center justify-between gap-1">
                  <span className="truncate text-muted-foreground">
                    {REVIEW_SETTING_LABELS[s.key] ?? s.key}
                  </span>
                  <span className="shrink-0 font-medium">{s.on_rate}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {rq.top_projects.length > 0 ? (
          <div className="space-y-1">
            <p className="font-medium text-muted-foreground">Top 项目质量</p>
            <div className="divide-y rounded-md border">
              {rq.top_projects.slice(0, 6).map((p) => (
                <div key={p.project_id} className="flex items-center justify-between gap-2 px-2 py-1.5">
                  <span className="truncate flex-1" title={p.project_name}>
                    {p.project_name}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{p.sessions} 轮</span>
                  <span className="shrink-0 font-medium text-emerald-600 dark:text-emerald-400">
                    {p.answered > 0 ? `${p.accuracy_rate}%` : "-"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="py-3 text-center text-muted-foreground">暂无刷题会话摘要</p>
        )}
      </div>
    </div>
  );
}

function SearchQualityCard({ data }: { data: TelemetryStatsResponse }) {
  const hasAny = data.search_quality.some((s) => s.queries > 0 || s.clicks > 0);
  return (
    <div className="flex min-w-0 flex-col rounded-lg border">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <Search className="size-4 text-teal-500" />
          搜索质量（零结果 & 点击率）
        </h3>
        <span className="text-xs text-muted-foreground">不含搜索原文</span>
      </div>

      <div className="p-3 text-xs tabular-nums">
        {!hasAny ? (
          <p className="py-6 text-center text-muted-foreground">暂无搜索质量数据</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="pb-1.5 font-medium">模块</th>
                  <th className="pb-1.5 text-right font-medium">查询</th>
                  <th className="pb-1.5 text-right font-medium">零结果率</th>
                  <th className="pb-1.5 text-right font-medium">点击率</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.search_quality.map((row) => (
                  <tr key={row.module} className="hover:bg-muted/40">
                    <td className="py-2 font-medium">
                      {SEARCH_MODULE_LABELS[row.module] ?? row.module}
                      {row.fallbacks > 0 && (
                        <span className="ml-1 text-[11px] font-normal text-muted-foreground">
                          (回退 {row.fallbacks})
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right">{row.queries}</td>
                    <td
                      className={`py-2 text-right font-medium ${
                        row.zero_result_rate >= 25
                          ? "text-rose-600 dark:text-rose-400"
                          : row.zero_result_rate >= 10
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-muted-foreground"
                      }`}
                    >
                      {row.queries > 0 ? `${row.zero_result_rate}%` : "-"}
                    </td>
                    <td className="py-2 text-right text-emerald-600 dark:text-emerald-400 font-medium">
                      {row.queries > 0 ? `${row.click_rate}%` : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function HomeAndFunnelCard({ data }: { data: TelemetryStatsResponse }) {
  const dw = data.daily_word_funnel;
  const pom = data.pomodoro_funnel;
  const hc = data.home_card_prefs;

  return (
    <div className="flex min-w-0 flex-col rounded-lg border">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <LayoutGrid className="size-4 text-amber-500" />
          首页卡片偏好 & 互动漏斗
        </h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          调布局 {hc.save_count} 次
        </span>
      </div>

      <div className="scrollbar-hidden max-h-72 space-y-3 overflow-y-auto p-3 text-xs tabular-nums">
        <div className="rounded-md bg-muted/50 p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-medium">每日一词</span>
            <span className="text-sky-600 dark:text-sky-400 font-medium">
              点开率 {dw.open_rate}%
            </span>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
            <span>曝光 {dw.impression}</span>
            <span>点开 {dw.open_detail}</span>
            <span>回顾点开 {dw.review_prompt_open}</span>
            <span>换一词 {dw.next_word}</span>
          </div>
        </div>

        <div className="rounded-md bg-muted/50 p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-medium">番茄钟（专注）</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              完成率 {pom.completion_rate}%
            </span>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
            <span>开始 {pom.focus_start}</span>
            <span>完成 {pom.focus_complete}</span>
            <span>中途重置 {pom.focus_reset}</span>
            <span>休息启动 {pom.break_start}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <MiniRankList
            title="常被隐藏卡片"
            items={hc.hidden_cards}
            labels={HOME_CARD_LABELS}
            emptyText="暂无隐藏记录"
          />
          <MiniRankList
            title="常被置顶卡片"
            items={hc.top_cards}
            labels={HOME_CARD_LABELS}
            emptyText="暂无排序记录"
          />
        </div>
      </div>
    </div>
  );
}

function ToolsInteractionCard({ data }: { data: TelemetryStatsResponse }) {
  const cacheRate = scheduleCacheRate(data.schedule_actions);

  return (
    <div className="flex min-w-0 flex-col rounded-lg border">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <SlidersHorizontal className="size-4 text-blue-500" />
          外链 · 绩点 · 课表页内交互
        </h3>
        {cacheRate !== null && (
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
            课表缓存命中 {cacheRate}%
          </span>
        )}
      </div>

      <div className="scrollbar-hidden max-h-72 space-y-3 overflow-y-auto p-3 text-xs tabular-nums">
        <MiniRankList
          title="发现页外链点击"
          items={data.discover_links}
          labels={DISCOVER_LINK_LABELS}
          emptyText="暂无外链点击"
        />
        <MiniRankList
          title="绩点计算器子功能"
          items={data.gpa_tool_actions}
          labels={GPA_ACTION_LABELS}
          emptyText="暂无绩点操作"
        />
        <MiniRankList
          title="课表交互"
          items={data.schedule_actions}
          labels={SCHEDULE_ACTION_LABELS}
          emptyText="暂无课表交互"
        />
      </div>
    </div>
  );
}

function FaultsAndMCPCard({ data }: { data: TelemetryStatsResponse }) {
  const img = data.image_errors;
  const modal = data.client_error_modals;
  const { technical, types, bindLimit, otherBusiness, unknown } = classifyModals(modal);

  return (
    <div className="flex min-w-0 flex-col rounded-lg border">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <AlertTriangle className="size-4 text-rose-500" />
          客户端与 MCP 遥测
        </h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          图片失败 {img.total} · 技术异常弹窗 {technical}
        </span>
      </div>

      <div className="scrollbar-hidden max-h-72 space-y-3 overflow-y-auto p-3 text-xs tabular-nums">
        <div className="space-y-1">
          <p className="flex items-center gap-1 font-medium text-muted-foreground">
            <ImageOff className="size-3.5 text-rose-500" />
            图片切流失败（共 {img.total} 次）
          </p>
          {img.total === 0 ? (
            <p className="text-muted-foreground">暂无图片失败记录</p>
          ) : (
            <div className="space-y-1">
              <div className="flex flex-wrap gap-1.5">
                {img.by_source.map((s) => (
                  <span key={s.key} className="rounded-md bg-rose-500/10 px-2 py-0.5 text-rose-600 dark:text-rose-400">
                    {IMAGE_SOURCE_LABELS[s.key] ?? s.key} {s.count}
                  </span>
                ))}
                {img.by_stage.map((s) => (
                  <span key={s.key} className="rounded-md bg-muted px-2 py-0.5">
                    {IMAGE_STAGE_LABELS[s.key] ?? s.key} {s.count}
                  </span>
                ))}
              </div>
              {img.by_page.length > 0 && (
                <p className="text-muted-foreground">
                  页面：{img.by_page.slice(0, 4).map((p) => `${IMAGE_PAGE_LABELS[p.key] ?? p.key}(${p.count})`).join("、")}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1 border-t pt-2">
          <p className="font-medium text-muted-foreground">
            客户端弹窗（共 {modal.total} 次）
          </p>
          {modal.total === 0 ? (
            <p className="text-muted-foreground">暂无报错弹窗</p>
          ) : (
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1.5">
                <span className="py-0.5 font-medium">技术异常 {technical}</span>
                {types.map((e) => (
                  <span key={e.key} className="rounded-md bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                    {ERROR_TYPE_LABELS[e.key] ?? e.key} {e.count}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 text-muted-foreground">
                <span>业务限制（课表绑定上限） {bindLimit}</span>
                {otherBusiness > 0 && <span>其他业务错误 {otherBusiness}</span>}
                {unknown > 0 && <span>未分类 {unknown}</span>}
              </div>
              {modal.top_routes.length > 0 && (
                <div className="divide-y rounded-md border">
                  <p className="px-2 py-1 text-muted-foreground">全部弹窗涉及的接口</p>
                  {modal.top_routes.slice(0, 5).map((r) => (
                    <div key={r.key} className="flex items-center justify-between gap-2 px-2 py-1">
                      <code className="truncate text-[11px] text-muted-foreground" title={r.key}>
                        {r.key === "other" ? "其他接口" : r.key}
                      </code>
                      <span className="shrink-0 font-medium">{r.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1 border-t pt-2">
          <p className="flex items-center gap-1 font-medium text-muted-foreground">
            <Bot className="size-3.5 text-violet-500" />
            MCP 工具调用（Top 6）
          </p>
          {data.mcp_tools.length === 0 ? (
            <p className="text-muted-foreground">暂无 MCP 调用</p>
          ) : (
            <div className="divide-y rounded-md border">
              {data.mcp_tools.slice(0, 6).map((m) => (
                <div key={m.tool} className="flex items-center justify-between gap-2 px-2 py-1">
                  <span className="truncate font-mono text-[11px]">{m.tool}</span>
                  <div className="flex shrink-0 items-center gap-2 text-muted-foreground">
                    <span>{m.calls} 次</span>
                    <span>{m.avg_latency_ms}ms</span>
                    {m.errors > 0 && (
                      <span className="text-rose-500">{m.error_rate}% 错</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatChip({ label, value, accent = "" }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-md bg-muted/50 px-1.5 py-1.5">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className={`text-sm font-bold ${accent}`}>{value}</div>
    </div>
  );
}

function MiniRankList({
  title,
  items,
  labels,
  emptyText,
}: {
  title: string;
  items: TelemetryNamedCount[];
  labels: Record<string, string>;
  emptyText: string;
}) {
  return (
    <div className="space-y-1">
      <p className="font-medium text-muted-foreground">{title}</p>
      {items.length === 0 ? (
        <p className="text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-0.5">
          {items.map((item) => (
            <li key={item.key} className="flex items-center justify-between gap-2">
              <span className="truncate">{labels[item.key] ?? item.key}</span>
              <span className="shrink-0 font-medium">{item.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
