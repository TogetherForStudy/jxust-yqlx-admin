import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { getUserTrail, logError, type LogRange } from "@/api/logs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { beijingTime, format, recent } from "./format";

const labels: Record<string, string> = {
  "POST /api/v0/auth/wechat-login": "微信登录",
  "POST /api/v0/auth/refresh": "续签登录",
  "GET /api/v0/questions/projects": "获取题库列表",
  "GET /api/v0/questions/list": "进入题库",
  "GET /api/v0/questions/:id": "获取题目详情",
  "POST /api/v0/questions/study": "上报学习",
  "POST /api/v0/questions/practice": "提交练习",
  synced_practice_to_db: "练习入库",
  synced_study_to_db: "学习入库",
  synced_usage_to_db: "题库使用入库",
};

export function UserTrail({ range, disabled }: { range: LogRange; disabled: boolean }) {
  const [input, setInput] = useState("");
  const [selection, setSelection] = useState({ userId: 0, page: 1, range });
  const { userId } = selection;
  const page = selection.range === range ? selection.page : 1;
  const valid = /^[1-9]\d{0,9}$/.test(input) && Number(input) <= 4294967295;
  const earliest = recent(30).start;
  const expired = range.end < earliest;
  const query = useQuery({
    queryKey: ["log-trail", range, userId, page],
    queryFn: ({ signal }) => getUserTrail(range, userId, page, signal),
    enabled: userId > 0 && !expired,
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  const canSearch = valid && !expired && !disabled && !query.isFetching;
  return (
    <div className="space-y-3">
      <form className="flex items-center gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (!canSearch) return;
        if (userId === Number(input) && page === 1) void query.refetch();
        else setSelection({ userId: Number(input), page: 1, range });
      }}>
        <Input className="h-8 max-w-64 text-sm" placeholder="用户 ID" aria-label="用户 ID"
          inputMode="numeric" maxLength={10} autoComplete="off" value={input}
          onChange={(e) => setInput(e.target.value.trim())} />
        <Button size="sm" type="submit" disabled={!canSearch}><Search />查询轨迹</Button>
      </form>
      <div className="text-xs text-muted-foreground">
        {expired ? "所选日期已超过 30 天保留期。" : (
          <>按操作时间倒序显示，最长保留 30 天。{range.start < earliest && "当前可查范围从 " + earliest + " 开始。"}</>
        )}
      </div>
      {!expired && userId > 0 && query.isPending && (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">正在检索操作轨迹…</p>
      )}
      {query.isError && (
        <p role="alert" className="py-8 text-center text-sm">
          {logError(query.error)} <Button size="sm" variant="link" disabled={disabled} onClick={() => query.refetch()}>重试</Button>
        </p>
      )}
      {!expired && query.isSuccess && (
        <TrailResults data={query.data} userId={userId} page={page} disabled={disabled}
          setPage={(page) => setSelection({ userId, page, range })} />
      )}
    </div>
  );
}

type TrailResultsProps = {
  data: Awaited<ReturnType<typeof getUserTrail>>;
  userId: number;
  page: number;
  disabled: boolean;
  setPage: (page: number) => void;
};

function TrailResults({ data, userId, page, disabled, setPage }: TrailResultsProps) {
  const { items, damaged, has_more } = data;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">用户 {userId}</h2>
        {damaged > 0 && <p className="text-xs text-amber-600">跳过 {damaged} 个受损片段，轨迹可能不完整</p>}
      </div>
      <ol className="divide-y rounded-lg border">
        {items.map((item, i) => (
          <li key={i} className="flex flex-wrap items-start gap-x-5 gap-y-1.5 px-3 py-3 text-xs tabular-nums">
            <time className="text-muted-foreground">
              {beijingTime(item.time_ms)}{item.time_ms % 1000 !== 0 && "." + String(item.time_ms % 1000).padStart(3, "0")}
            </time>
            <div className="order-last w-full space-y-1 sm:order-none sm:w-auto sm:flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {labels[item.route] && <span className="font-medium">{labels[item.route]}</span>}
                {item.project_id && <span>题库 #{item.project_id}</span>}
                {item.question_id && <span>题目 #{item.question_id}</span>}
              </div>
              {item.status > 0 && <div className="select-text font-mono break-all text-muted-foreground">{item.route}</div>}
              {item.request_id && <div className="select-text font-mono break-all">请求 ID {item.request_id}</div>}
            </div>
            {item.status > 0 ? (
              <>
                <span className={"ml-auto " + (item.status >= 400 || item.code ? "text-destructive" : "text-muted-foreground")}>
                  HTTP {item.status}{item.code ? " · 业务码 " + item.code : ""}
                </span>
                <span className="min-w-14 text-right">{format(item.latency_us / 1000, " ms")}</span>
              </>
            ) : <span className="ml-auto text-muted-foreground">历史入库记录</span>}
          </li>
        ))}
        {!items.length && <li className="py-12 text-center text-sm text-muted-foreground">所选范围内暂无该用户的操作记录</li>}
      </ol>
      {(page > 1 || has_more) && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <Button size="sm" variant="outline" disabled={page === 1 || disabled} onClick={() => setPage(page - 1)}>上一页</Button>
          <span>第 {page} 页</span>
          <Button size="sm" variant="outline" disabled={!has_more || disabled} onClick={() => setPage(page + 1)}>下一页</Button>
        </div>
      )}
    </>
  );
}
