import type { LogOverview, TrafficScope } from "@/api/logs";
import { averageQps, errorPercent, trafficFor } from "./format.ts";

type Period = LogOverview["daily"][number] | LogOverview["hourly"][number];

function periodPoint(label: string, row: Period | undefined, scope: TrafficScope | "mcp") {
  // 缺失归档和确实为零的时段分开画。日活、新增和正确率来自业务库。
  const day = row && "day" in row ? row : undefined;
  const log = row?.minutes ? row : undefined;
  const traffic = log && scope !== "mcp" ? trafficFor(log, scope) : undefined;
  const http = scope === "mcp" ? log?.mcp : traffic ?? undefined;
  return {
    label,
    day: log && day?.day,
    minutes: scope === "mcp" ? log?.minutes : traffic?.minutes,
    peakAt: traffic?.peak_at?.slice(11),
    values: {
      peak: traffic?.peak_qps,
      average: traffic ? averageQps(traffic) : undefined,
      latency: http?.average_ms,
      p95: http?.p95_ms,
      p99: http?.p99_ms,
      requests: http?.requests,
      bytes: http?.bytes,
      slow: http?.slow,
      httpErrors: http && http.client_errors + http.server_errors,
      clientErrors: http?.client_errors,
      serverErrors: http?.server_errors,
      businessErrors: http?.business_errors,
      errorRate: http && errorPercent(http),
      active: day?.active,
      signups: day?.signups,
      reviewers: log?.reviewers,
      reviews: log && log.practice + log.study,
      practice: log?.practice,
      study: log?.study,
      accuracy: day?.accuracy,
    },
  };
}

export type TrendPoint = ReturnType<typeof periodPoint>;

export function trendPoints({ daily, hourly }: Pick<LogOverview, "daily" | "hourly">, scope: TrafficScope | "mcp" = "site") {
  if (daily.length !== 1) return daily.map((row) => periodPoint(row.day, row, scope));

  const hours = new Map(hourly.map((row) => [row.hour, row]));
  return Array.from({ length: 24 }, (_, hour) =>
    periodPoint(String(hour).padStart(2, "0") + ":00", hours.get(hour), scope));
}
