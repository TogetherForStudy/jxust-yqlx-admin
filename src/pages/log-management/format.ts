import type { LogHTTP, LogPeriod, LogRange, LogTraffic, TrafficScope } from "@/api/logs";

const formatter = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
const smallValues = new Intl.NumberFormat("zh-CN", { maximumSignificantDigits: 2 });

export function format(value: number | null | undefined, unit = "") {
  if (unit === "%" && value != null && value > 0 && value < 0.01) return smallValues.format(value) + unit;
  return value == null ? "—" : formatter.format(value) + unit;
}

export function errorPercent(row: LogHTTP) {
  return row.requests ? (row.client_errors + row.server_errors) * 100 / row.requests : null;
}

export function errorRate(row: LogHTTP) {
  return format(errorPercent(row), "%");
}

export function trafficFor(row: LogPeriod, scope: TrafficScope) {
  return scope === "site" ? row.site ?? row : row.mini_program;
}

// 旧接口只在顶层单列 MCP，新接口的 site 已包含 MCP。
export function averageQps(row: LogTraffic & { mcp?: LogHTTP }) {
  if (!row.minutes) return null;
  return (row.requests + (row.mcp?.requests ?? 0)) / (row.minutes * 60);
}

const qpsFormatter = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 3 });
export function formatQps(value: number | null) {
  if (value === null) return "—";
  return value > 0 && value < 0.001 ? smallValues.format(value) : qpsFormatter.format(value);
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return format(bytes, " B");
  if (bytes < 1024 ** 2) return format(bytes / 1024, " KiB");
  if (bytes < 1024 ** 3) return format(bytes / 1024 ** 2, " MiB");
  return format(bytes / 1024 ** 3, " GiB");
}

const dayMs = 86400000;
export function beijingTime(ms = Date.now()) {
  return new Date(ms + 8 * 3600000).toISOString().slice(0, 19).replace("T", " ");
}

export function recent(days: number, offset = 0): LogRange {
  const end = Date.now() - offset * dayMs;
  return {
    start: beijingTime(end - (days - 1) * dayMs).slice(0, 10),
    end: beijingTime(end).slice(0, 10),
  };
}

export function dateError({ start, end }: LogRange) {
  if (!start || !end || start > end || end > recent(1).end) return "请选择有效的起止日期";
  if (Date.parse(end) - Date.parse(start) > 365 * dayMs) return "一次最多查询 366 天";
  return "";
}
