import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Search } from "lucide-react";
import { getLogIssues, logError, type LogIssue, type LogRange } from "@/api/logs";
import { AdminSearchInput } from "@/components/admin-list";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { beijingTime, format } from "./format";

const actions: Record<string, string> = {
  http_error_response: "服务端错误",
  slow_request: "慢请求",
  panic_recovered: "Panic",
  auth_admin_login_limited: "后台登录限流",
  mcp_slow: "MCP 耗时样本",
};

function IssueDetail({ issue, onClose }: { issue: LogIssue; onClose: () => void }) {
  const fields = [
    ["事件", issue.action], ["接口", issue.route], ["HTTP 状态", issue.status], ["业务码", issue.code],
    ["耗时", issue.latency_ms == null ? null : format(issue.latency_ms, " ms")],
    ["合并次数", issue.count], ["原因", issue.reason], ["请求 ID", issue.request_id], ["代码位置", issue.trace],
  ];
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{actions[issue.action] || "异常样本"}</DialogTitle>
          <DialogDescription>{beijingTime(issue.time * 1000)} 北京时间</DialogDescription>
        </DialogHeader>
        <dl className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] gap-2.5 text-sm">
          {fields.map(([label, value]) => value != null && value !== "" && (
            <div className="contents" key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="select-text font-mono text-xs leading-5 break-all whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export function Issues({ range, disabled }: { range: LogRange; disabled: boolean }) {
  const [keyword, setKeyword] = useState("");
  const [filter, setFilter] = useState({ q: "", action: "", page: 1 });
  const [selected, setSelected] = useState<LogIssue>();
  const query = useQuery({
    queryKey: ["log-issues", range, filter],
    queryFn: ({ signal }) => getLogIssues(range, filter, signal),
    retry: false,
    staleTime: 60_000,
  });
  const busy = disabled || query.isFetching;
  return (
    <div className="space-y-3">
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        if (filter.q === keyword.trim() && filter.page === 1) void query.refetch();
        else setFilter({ ...filter, q: keyword.trim(), page: 1 });
      }}>
        <select className="h-8 rounded-md border bg-background px-2 text-xs" aria-label="异常类型" disabled={busy}
          value={filter.action} onChange={(e) => setFilter({ q: keyword.trim(), action: e.target.value, page: 1 })}>
          <option value="">全部类型</option>
          {Object.entries(actions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <div className="min-w-32 flex-1 sm:max-w-sm">
          <AdminSearchInput aria-label="搜索异常" placeholder="接口、请求 ID、状态码或原因" type="search" maxLength={120}
            value={keyword} onChange={(e) => setKeyword(e.target.value)} />
        </div>
        <Button size="sm" disabled={busy} type="submit"><Search />搜索</Button>
        {filter.q && <Button type="button" variant="ghost" size="sm" disabled={busy}
          onClick={() => { setKeyword(""); setFilter({ ...filter, q: "", page: 1 }); }}>清除搜索</Button>}
      </form>
      {query.isError ? (
        <p role="alert" className="py-8 text-center text-sm">
          {logError(query.error)} <Button size="sm" variant="link" onClick={() => query.refetch()}>重试</Button>
        </p>
      ) : query.isPending ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">正在查找异常样本…</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            每个实例按分钟合并同类异常，时间和请求 ID 来自首条样本。样本最长保留 90 天。
            {query.data.damaged > 0 && <span className="text-amber-600">已跳过 {query.data.damaged} 个受损片段。</span>}
          </p>
          <div className="divide-y overflow-hidden rounded-lg border">
            {query.data.items.map((item, index) => (
              <button key={index} type="button" onClick={() => setSelected(item)}
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-left text-xs tabular-nums transition-colors hover:bg-muted/50">
                <span className="text-muted-foreground">{beijingTime(item.time * 1000).slice(5)}</span>
                <span className={item.action === "slow_request" ? "text-amber-600" : "text-destructive"}>
                  {actions[item.action] || item.action}
                </span>
                <span className="order-last w-full truncate font-mono sm:order-none sm:w-auto sm:flex-1">{item.route || item.reason}</span>
                {item.status && <span>HTTP {item.status}</span>}
                {item.latency_ms != null && <span className="text-muted-foreground">{format(item.latency_ms, " ms")}</span>}
                <span className="ml-auto">{format(item.count)} 次</span><ChevronRight className="size-4 text-muted-foreground" />
              </button>
            ))}
            {!query.data.items.length && <p className="py-12 text-center text-sm text-muted-foreground">所选范围内暂无匹配的异常样本</p>}
          </div>
          {(filter.page > 1 || query.data.has_more) && (
            <div className="flex items-center justify-end gap-2 text-xs">
              <Button size="sm" variant="outline" disabled={busy || filter.page === 1}
                onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>上一页</Button>
              第 {filter.page} 页
              <Button size="sm" variant="outline" disabled={busy || !query.data.has_more}
                onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>下一页</Button>
            </div>
          )}
        </>
      )}
      {selected && <IssueDetail issue={selected} onClose={() => setSelected(undefined)} />}
    </div>
  );
}
