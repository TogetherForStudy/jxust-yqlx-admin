import { memo, useState, type ReactNode } from "react";
import type { LogOverview, TrafficScope } from "@/api/logs";
import { Button } from "@/components/ui/button";
import { trendPoints, type TrendPoint } from "./trend-data";
import { TrendPlot, type Series } from "./trend-plot";

const blue = "#2563eb";
const teal = "#0d9488";
const amber = "#d97706";
const violet = "#805ad5";
const rose = "#e11d48";

type ChartProps = {
  points: TrendPoint[];
  onDay?: (day: string) => void;
  title: string;
  series: Series[];
  compare?: boolean;
  action?: ReactNode;
};

function TrendCard({ title, points, series, compare, onDay, action }: ChartProps) {
  const [selected, setSelected] = useState(0);
  const [hidden, setHidden] = useState<string[]>([]);
  const shown = compare ? series.filter((item) => !hidden.includes(item.key)) : [series[selected]];

  function toggle(item: Series, index: number) {
    if (!compare) {
      setSelected(index);
    } else if (hidden.includes(item.key)) {
      setHidden(hidden.filter((key) => key !== item.key));
    } else if (shown.length > 1) {
      setHidden([...hidden, item.key]);
    }
  }

  return (
    <section className="min-w-0 rounded-lg border bg-card p-3 sm:p-4" aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="text-sm font-semibold leading-6">{title}</h2>
        <div className="flex flex-wrap items-center gap-0.5">
          {series.length > 1 && series.map((item, index) => {
            const visible = shown.includes(item);
            return (
              <Button type="button" key={item.key} size="xs" variant={!compare && visible ? "secondary" : "ghost"}
                className="gap-1.5 px-1.5 font-normal text-muted-foreground aria-pressed:text-foreground"
                aria-pressed={visible} aria-disabled={compare && visible && shown.length === 1}
                onClick={() => toggle(item, index)}>
                {(compare || visible) && <span className="size-2 rounded-full border" style={{
                  backgroundColor: visible ? item.color : "transparent", borderColor: item.color,
                }} />}
                {item.label}
              </Button>
            );
          })}
        </div>
        {action}
      </div>
      <TrendPlot title={title} points={points} series={shown} onDay={onDay}
        type={compare || shown[0].unit === "%" ? "line" : "bar"} />
    </section>
  );
}

export const LogTrends = memo(function LogTrends({ data, onDay, scope, onScope }: {
  data: LogOverview; onDay?: (day: string) => void;
  scope: TrafficScope | "mcp"; onScope?: (scope: TrafficScope) => void;
}) {
  const mcp = scope === "mcp";
  const label = scope === "mini_program" ? "小程序" : "全站";
  const single = data.daily.length === 1;
  const hasLogs = data.summary.minutes > 0;
  if (!hasLogs && (single || mcp)) return null;

  const shared = { points: trendPoints(data, scope), onDay };
  const users: Series[] = [];
  const reviews: Series[] = [];
  if (hasLogs) {
    users.push({ key: "reviewers", label: "刷题人数", color: teal, unit: "人" });
    reviews.push(
      { key: "reviews", label: "总次数", color: teal },
      { key: "practice", label: "练习", color: blue },
      { key: "study", label: "学习", color: violet },
    );
  }
  if (!single) {
    users.unshift({ key: "active", label: "日活", color: violet, unit: "人" });
    users.push({ key: "signups", label: "新增", color: amber, unit: "人" });
    reviews.push({ key: "accuracy", label: "上报正确率", color: teal, unit: "%" });
  }

  return (
    <div className="@container">
      <div key={single ? "hour" : hasLogs ? "day" : "business"} className="grid gap-3 @min-[840px]:grid-cols-2">
        {hasLogs && !mcp && <>
          <TrendCard {...shared} title="QPS" compare action={
            <div role="group" aria-label="HTTP 统计范围" className="inline-flex rounded-md border p-0.5">
              {(["mini_program", "site"] as const).map((value) => (
                <Button key={value} type="button" size="xs" variant={scope === value ? "default" : "ghost"}
                  aria-pressed={scope === value} disabled={value === "mini_program" && !data.summary.mini_program}
                  onClick={() => onScope?.(value)}>
                  {value === "mini_program" ? "小程序" : "全站"}
                </Button>
              ))}
            </div>
          } series={[
            { key: "peak", label: "峰值", color: blue, unit: "QPS" },
            { key: "average", label: "平均", color: teal, unit: "QPS" },
          ]} />
          <TrendCard {...shared} title="响应耗时" compare series={[
            { key: "latency", label: "平均", color: teal, unit: "ms" },
            { key: "p95", label: "P95 上界", color: amber, unit: "ms" },
            { key: "p99", label: "P99 上界", color: violet, unit: "ms" },
          ]} />
        </>}
        {hasLogs && <>
          <TrendCard {...shared} title={mcp ? "MCP 流量" : label + "流量"} series={[
            { key: "requests", label: "请求量", color: blue },
            { key: "bytes", label: "响应大小", color: violet, unit: "bytes" },
            { key: "slow", label: mcp ? "耗时 ≥ 1s" : "慢请求 ≥ 1s", color: amber },
          ]} />
          <TrendCard {...shared} title="错误分析" series={[
            { key: "httpErrors", label: "HTTP 错误", color: rose },
            { key: "clientErrors", label: "4xx", color: amber },
            { key: "serverErrors", label: "5xx", color: rose },
            { key: "errorRate", label: "HTTP 错误率", color: rose, unit: "%" },
            { key: "businessErrors", label: "业务错误", color: violet },
          ]} />
        </>}
        {!mcp && <TrendCard {...shared} title={single ? "刷题人数" : "用户人数"} compare series={users} />}
        {!mcp && (hasLogs || data.summary.answers > 0) &&
          <TrendCard {...shared} title={hasLogs ? "刷题趋势" : "上报正确率"} series={reviews} />}
      </div>
    </div>
  );
});
