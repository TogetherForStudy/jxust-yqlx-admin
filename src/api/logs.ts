import client, { ApiError, unwrap } from "./client";

export type LogRange = { start: string; end: string };
export type ReportKind = "summary" | "full";

export interface LogHTTP {
  requests: number;
  client_errors: number;
  server_errors: number;
  business_errors: number;
  slow: number;
  bytes: number;
  average_ms: number | null;
  p95_ms: number | null;
  p99_ms: number | null;
}

export type TrafficScope = "mini_program" | "site";

export interface LogTraffic extends LogHTTP {
  minutes: number;
  peak_qps: number;
  peak_at: string;
}

export interface LogPeriod extends LogTraffic {
  mcp?: LogHTTP;
  site?: LogTraffic;
  mini_program?: LogTraffic | null;
  practice: number;
  study: number;
  reviewers: number | null;
  omitted: number;
}

export interface LogSummary extends LogPeriod {
  active: number;
  signups: number;
  accuracy: number | null;
  answers: number;
  correct: number;
}

export interface LogOverview {
  recovered: number;
  journal_errors: number;
  omitted_operations: number;
  missing_minutes: number;
  archive_bytes: number;
  archive_budget: number;
  summary: LogSummary;
  daily: (LogSummary & { day: string })[];
  hourly: (LogPeriod & { hour: number })[];
  routes: (LogHTTP & { route: string })[];
  damaged: number;
}

export interface LogIssue {
  time: number;
  action: string;
  count: number;
  route?: string;
  status?: number;
  code?: number;
  latency_ms?: number;
  request_id?: string;
  reason?: string;
  trace?: string;
}

type IssuePage = { items: LogIssue[]; has_more: boolean; damaged: number };
export interface Operation {
  time_ms: number;
  route: string;
  status: number;
  code?: number;
  latency_us: number;
  question_id?: number;
  project_id?: number;
  request_id?: string;
}

type TrailPage = { items: Operation[]; has_more: boolean; damaged: number };
type IssueFilter = { q: string; action: string; page: number };

const path = "/admin/stats/logs";
const timeout = 100_000;

export function getLogOverview(range: LogRange, signal: AbortSignal) {
  return unwrap<LogOverview>(client.get(path, { params: range, timeout, signal }));
}

export function getLogIssues(range: LogRange, filter: IssueFilter, signal: AbortSignal) {
  return unwrap<IssuePage>(client.get(path + "/issues", {
    params: { ...range, ...filter }, timeout, signal,
  }));
}

export function getUserTrail(range: LogRange, userId: number, page: number, signal: AbortSignal) {
  return unwrap<TrailPage>(client.post(path + "/trail", {
    ...range, user_id: userId, page,
  }, { signal, timeout: 35_000 }));
}

export async function downloadLogReport(range: LogRange, kind: ReportKind) {
  const { data } = await client.get<Blob>(path + "/download", {
    params: { ...range, kind }, responseType: "blob", timeout: 300_000,
  });
  if (!data.size || !data.type.startsWith("application/zip")) throw new Error("报表文件无效，请重试");
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `metrics-${range.start}-${range.end}-${kind}.zip`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function logError(error: Error) {
  if (error instanceof ApiError) {
    switch (error.statusCode) {
      case 10003: return "请选择有效日期，范围最多 366 天";
      case 10005: return "服务器正在生成其他报表，请稍后再试";
      case 10006: return "当前账号缺少后台统计管理权限";
      case 10009: return "日志分析服务暂不可用，请检查归档目录和报表运行环境";
    }
  }
  return error.message;
}
