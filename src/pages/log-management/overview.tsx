import { useState } from "react";
import { Activity, AlertTriangle, BookOpen, ChartColumn, Gauge, HardDrive, Users, type LucideIcon } from "lucide-react";
import type { LogOverview, LogPeriod, TrafficScope } from "@/api/logs";
import { AdminSearchInput } from "@/components/admin-list";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { averageQps, errorRate, format, formatBytes, formatQps, trafficFor } from "./format";
import { LogTrends } from "./trends";

type OverviewProps = { data: LogOverview; onDay: (day: string) => void; disabled: boolean };

function Stat({ label, value, detail, icon: Icon, color }: {
  label: string; value: string; detail: string; icon: LucideIcon; color: string;
}) {
  return (
    <div className="rounded-lg border px-3 py-2.5 tabular-nums">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className={`size-3.5 ${color}`} />{label}
      </div>
      <div className="my-1 text-xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground">{detail}</div>
    </div>
  );
}

function Coverage({ data }: { data: LogOverview }) {
  const { summary, missing_minutes: missing } = data;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
      {summary.minutes === 0 ? (
        <p role="status">所选日期暂无分钟归档，活跃和新增人数来自业务数据库。</p>
      ) : (
        <p>
          已归档 {format(summary.minutes)} 分钟
          {missing > 0 && <span className="text-amber-700 dark:text-amber-400"> · 缺少 {format(missing)} 分钟，按现有记录统计</span>}
          {summary.reviewers === null && <span> · 部分分钟缺少人数去重数据</span>}
          {summary.omitted > 0 && <span> · 超出采样上限 {format(summary.omitted)} 次</span>}
          {data.recovered > 0 && <span> · 已恢复 {format(data.recovered)} 个片段</span>}
          {data.journal_errors > 0 && <span className="text-amber-600"> · 恢复日志异常 {format(data.journal_errors)} 次</span>}
          {data.omitted_operations > 0 && <span className="text-amber-600"> · 缺少 {format(data.omitted_operations)} 条操作</span>}
        </p>
      )}
      <span className="inline-flex items-center gap-1.5">
        <HardDrive className="size-3.5" />全部归档 {formatBytes(data.archive_bytes)} / {formatBytes(data.archive_budget)}
      </span>
    </div>
  );
}

export function LogOverviewPanel({ data, onDay, disabled, scope, onScope }: OverviewProps & {
  scope: TrafficScope; onScope: (scope: TrafficScope) => void;
}) {
  const { summary: s, daily } = data;
  const selected = s.mini_program ? scope : "site";
  const label = selected === "site" ? "全站" : "小程序";
  const http = trafficFor(s, selected);
  const hasLogs = s.minutes > 0;
  const single = daily.length === 1;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label={label + "请求量"} icon={Activity} color="text-blue-500" value={http?.minutes ? format(http.requests) : "—"}
          detail={http?.minutes ? "响应 " + formatBytes(http.bytes) : "暂无归档"} />
        <Stat label="活跃人数" icon={Users} color="text-violet-500" value={format(s.active)}
          detail={"新增 " + format(s.signups) + " 人"} />
        <Stat label="刷题人数" icon={BookOpen} color="text-emerald-500" value={hasLogs ? format(s.reviewers) : "—"}
          detail={hasLogs ? "练习与学习 " + format(s.practice + s.study) + " 次" : "暂无归档"} />
        <Stat label={label + "峰值 QPS"} icon={ChartColumn} color="text-sky-500" value={http?.minutes ? format(http.peak_qps) : "—"}
          detail={http?.peak_at.slice(5) || "—"} />
        <Stat label="P95 耗时上界" icon={Gauge} color="text-amber-500" value={format(http?.p95_ms, " ms")}
          detail={http?.p99_ms == null ? "P99 暂无数据" : "P99 ≤ " + format(http.p99_ms, " ms")} />
        <Stat label="HTTP 错误率" icon={AlertTriangle} color="text-rose-500" value={http ? errorRate(http) : "—"}
          detail={http?.minutes ? `4xx ${format(http.client_errors)} · 5xx ${format(http.server_errors)}` : "暂无归档"} />
      </div>
      <Coverage data={data} />
      {hasLogs && !s.mini_program && <p role="status" className="text-xs text-muted-foreground">
        该时段缺少来源记录，仅提供全站统计
      </p>}
      {selected === "mini_program" && http && http.minutes < s.minutes && (
        <p role="status" className="text-xs text-amber-700 dark:text-amber-400">
          小程序 HTTP 指标仅覆盖有来源记录的 {format(http.minutes)} 分钟
        </p>
      )}
      <LogTrends data={data} onDay={disabled ? undefined : onDay} scope={selected} onScope={onScope} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{single && hasLogs ? "分时明细" : "每日明细"}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          练习 {hasLogs ? format(s.practice) : "—"} · 学习 {hasLogs ? format(s.study) : "—"}
          {s.answers > 0 && <> · 上报正确率 {format(s.accuracy, "%")}（{format(s.correct)}/{format(s.answers)}）</>}
        </span>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table className="text-right text-xs tabular-nums [&_th]:text-right [&_th:first-child]:text-left">
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>{single && hasLogs ? "时间" : "日期"}</TableHead>
              {(!single || !hasLogs) && <TableHead>日活</TableHead>}
              {["请求量", label + "平均 QPS", label + "峰值 QPS", "刷题人数", "练习", "学习", "P95 上界", "慢请求 ≥ 1s", "HTTP 错误率", "HTTP 统计分钟"].map((label) =>
                <TableHead key={label}>{label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {single && hasLogs ? [...data.hourly].reverse().map((row) => (
              <TableRow key={row.hour}>
                <TableCell className="text-left">{String(row.hour).padStart(2, "0")}:00</TableCell>
                <PeriodCells row={row} scope={selected} />
              </TableRow>
            )) : [...daily].reverse().map((row) => (
              <TableRow key={row.day}>
                <TableCell className="text-left">
                  {row.minutes ? <button className="cursor-pointer text-primary hover:underline" disabled={disabled}
                    title="查看分时明细" onClick={() => onDay(row.day)}>{row.day}</button> : row.day}
                </TableCell>
                <TableCell>{format(row.active)}</TableCell>
                <PeriodCells row={row} scope={selected} />
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function PeriodCells({ row, scope }: { row: LogPeriod; scope: TrafficScope }) {
  const http = trafficFor(row, scope);
  if (!row.minutes) return <TableCell colSpan={10} className="text-center text-muted-foreground">暂无归档</TableCell>;
  return (
    <>
      <TableCell>{format(http?.requests)}</TableCell>
      <TableCell>{http ? formatQps(averageQps(http)) : "—"}</TableCell><TableCell>{format(http?.peak_qps)}</TableCell>
      <TableCell>{format(row.reviewers)}</TableCell><TableCell>{format(row.practice)}</TableCell>
      <TableCell>{format(row.study)}</TableCell><TableCell>{format(http?.p95_ms, " ms")}</TableCell>
      <TableCell>{format(http?.slow)}</TableCell><TableCell>{http ? errorRate(http) : "—"}</TableCell>
      <TableCell>{format(http?.minutes)}</TableCell>
    </>
  );
}

export function MCPPanel({ data, onDay, disabled }: OverviewProps) {
  const mcp = data.summary.mcp;
  return (
    <div className="space-y-4">
      {mcp && <>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="MCP 请求量" icon={Activity} color="text-blue-500" value={format(mcp.requests)}
            detail={"响应 " + formatBytes(mcp.bytes)} />
          <Stat label="耗时 ≥ 1s" icon={Gauge} color="text-amber-500" value={format(mcp.slow)}
            detail="含 SSE 连接保持时间" />
          <Stat label="HTTP 错误率" icon={AlertTriangle} color="text-rose-500" value={errorRate(mcp)}
            detail={`4xx ${format(mcp.client_errors)} · 5xx ${format(mcp.server_errors)}`} />
        </div>
        <LogTrends data={data} onDay={disabled ? undefined : onDay} scope="mcp" />
      </>}
      <RouteTable data={data} mcp />
    </div>
  );
}

export function RouteTable({ data, mcp = false }: { data: LogOverview; mcp?: boolean }) {
  const [filter, setFilter] = useState("");
  const [sortBy, setSortBy] = useState<"requests" | "slow" | "server_errors" | "p95_ms">("requests");
  const routes = data.routes.filter(({ route }) => /(?:^| )\/api\/mcp\/?$/.test(route) === mcp)
    .filter(({ route }) => route.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a, b) => (b[sortBy] ?? 0) - (a[sortBy] ?? 0));
  return (
    <div className="space-y-3">
      <Coverage data={data} />
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 sm:max-w-xs">
          <AdminSearchInput aria-label="筛选接口" placeholder="按路径或请求方法筛选" value={filter}
            onChange={(e) => setFilter(e.target.value)} />
        </div>
        <select className="h-8 rounded-md border bg-background px-2 text-xs" aria-label="接口排序" value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
          <option value="requests">请求量最高</option><option value="p95_ms">P95 最长</option>
          <option value="slow">{mcp ? "耗时 ≥ 1s 最多" : "慢请求最多"}</option><option value="server_errors">5xx 最多</option>
        </select>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table className="text-right text-xs tabular-nums [&_th]:text-right [&_th:first-child]:text-left">
          <TableHeader className="bg-muted/50">
            <TableRow>
              {["接口", "请求量", "平均耗时", "P95 上界", "P99 上界", mcp ? "耗时 ≥ 1s" : "慢请求 ≥ 1s", "4xx", "5xx", "业务错误", "响应大小"].map((label) =>
                <TableHead key={label}>{label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {routes.map((row) => (
              <TableRow key={row.route}>
                <TableCell className="max-w-96 text-left font-mono break-all whitespace-normal">{row.route}</TableCell>
                <TableCell>{format(row.requests)}</TableCell><TableCell>{format(row.average_ms, " ms")}</TableCell>
                <TableCell>{format(row.p95_ms, " ms")}</TableCell><TableCell>{format(row.p99_ms, " ms")}</TableCell>
                <TableCell>{format(row.slow)}</TableCell><TableCell>{format(row.client_errors)}</TableCell>
                <TableCell className={row.server_errors ? "font-medium text-destructive" : ""}>{format(row.server_errors)}</TableCell>
                <TableCell>{format(row.business_errors)}</TableCell><TableCell>{formatBytes(row.bytes)}</TableCell>
              </TableRow>
            ))}
            {!routes.length && <TableRow><TableCell colSpan={10} className="py-10 text-center text-muted-foreground">暂无匹配的接口记录</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
