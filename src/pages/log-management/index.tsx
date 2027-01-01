import { useCallback, useState, type FormEvent } from "react";
import { useIsFetching, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Download, FileArchive, LoaderCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { downloadLogReport, getLogOverview, logError, type LogRange, type ReportKind, type TrafficScope } from "@/api/logs";
import { useAuthStore } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dateError, recent } from "./format";
import { LogOverviewPanel, MCPPanel, RouteTable } from "./overview";
import { Issues } from "./issues";
import { UserTrail } from "./user-trail";

const periods = [
  { days: 1, label: "今天" }, { days: 1, label: "昨天", offset: 1 },
  { days: 7, label: "近 7 天" }, { days: 30, label: "近 30 天" },
];

function sameRange(a: LogRange, b: LogRange) {
  return a.start === b.start && a.end === b.end;
}

export default function LogManagementPage() {
  const allowed = useAuthStore((s) => s.canViewLogs);
  if (!allowed) return <p className="m-auto text-sm text-muted-foreground">当前账号缺少后台统计管理权限</p>;
  return <LogWorkspace />;
}

function LogWorkspace() {
  const [range, setRange] = useState(() => recent(7));
  const [draft, setDraft] = useState(range);
  const [scope, setScope] = useState<TrafficScope>("mini_program");
  const [tab, setTab] = useState("overview");
  const canViewTrails = useAuthStore((s) => s.canViewTrails);
  const activeTab = tab === "trail" && !canViewTrails ? "overview" : tab;
  const client = useQueryClient();
  const issuesBusy = useIsFetching({ queryKey: ["log-issues"] }) > 0;
  const trailBusy = useIsFetching({ queryKey: ["log-trail"] }) > 0;
  const overview = useQuery({
    queryKey: ["log-overview", range],
    queryFn: ({ signal }) => getLogOverview(range, signal),
    enabled: activeTab === "overview" || activeTab === "routes" || activeTab === "mcp",
    retry: false,
    staleTime: 60_000,
  });
  const download = useMutation({
    mutationFn: (kind: ReportKind) => downloadLogReport(range, kind),
    onError: (err) => toast.error(logError(err)),
  });
  const busy = overview.isFetching || issuesBusy || trailBusy || download.isPending;
  const changed = !sameRange(range, draft);
  const invalid = dateError(draft);

  const apply = useCallback((next: LogRange) => {
    setDraft(next);
    setRange(next);
  }, []);
  const showDay = useCallback((day: string) => apply({ start: day, end: day }), [apply]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (invalid || busy) return;
    if (changed) apply(draft);
    else if (activeTab === "issues" || activeTab === "trail") {
      void client.refetchQueries({ queryKey: ["log-" + activeTab, range], type: "active" });
    }
    else void overview.refetch();
  }

  return (
    <div className="scrollbar-hidden min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-lg border p-0.5">
          {periods.map(({ days, label, offset }) => {
            const next = recent(days, offset);
            const selected = sameRange(range, next);
            return (
              <Button key={label} size="sm" variant={selected ? "default" : "ghost"} aria-pressed={selected}
                className="h-7 px-2.5 text-xs" disabled={busy} onClick={() => apply(next)}>
                {label}
              </Button>
            );
          })}
        </div>
        <form className="order-last flex w-full flex-wrap items-center gap-2 xl:order-none xl:w-auto" onSubmit={submit}>
          <span className="text-xs text-muted-foreground max-sm:hidden">北京时间</span>
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Input aria-label="开始日期" type="date" required max={recent(1).end}
              className="h-8 w-32 flex-1 px-2 text-xs md:w-36" value={draft.start}
              onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
            <span className="text-xs text-muted-foreground">至</span>
            <Input aria-label="结束日期" type="date" required min={draft.start} max={recent(1).end}
              className="h-8 w-32 flex-1 px-2 text-xs md:w-36" value={draft.end}
              onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
          </div>
          <Button variant="outline" size="sm" type="submit" disabled={busy || !!invalid}>
            {changed ? "查询" : <><RefreshCw className={overview.isFetching || issuesBusy || trailBusy ? "animate-spin" : ""} />刷新</>}
          </Button>
        </form>
        {activeTab !== "trail" && <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" disabled={busy || changed || !!invalid}>
              {download.isPending ? <><LoaderCircle className="animate-spin" />生成中…</> :
                <><Download />下载报表<ChevronDown className="size-3.5" /></>}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => download.mutate("summary")}><FileArchive />精简报表 · 3 张 CSV</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => download.mutate("full")}><FileArchive />完整报表 · 10 张 CSV</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>
      {changed && <p role="status" className="text-xs text-amber-600">
        {invalid || `当前显示 ${range.start} 至 ${range.end}，点击查询应用新日期`}
      </p>}
      <Tabs value={activeTab} onValueChange={setTab} className="min-w-0 gap-4">
        <TabsList variant="line" className="w-full justify-start gap-1 overflow-x-auto border-b px-0 sm:gap-3 max-sm:[&_button]:px-1 max-sm:[&_button]:text-xs">
          <TabsTrigger value="overview" disabled={busy} className="flex-none">数据概览</TabsTrigger>
          <TabsTrigger value="routes" disabled={busy} className="flex-none">接口分析</TabsTrigger>
          <TabsTrigger value="mcp" disabled={busy} className="flex-none">MCP</TabsTrigger>
          <TabsTrigger value="issues" disabled={busy} className="flex-none">异常样本</TabsTrigger>
          {canViewTrails && <TabsTrigger value="trail" disabled={busy} className="flex-none">操作轨迹</TabsTrigger>}
        </TabsList>
        {activeTab === "trail" ? (
          <TabsContent value="trail">
            <UserTrail range={range} disabled={busy || changed} />
          </TabsContent>
        ) : activeTab === "issues" ? (
          <TabsContent value="issues">
            <Issues key={range.start + range.end} range={range} disabled={download.isPending} />
          </TabsContent>
        ) : overview.isPending ? (
          <p role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" />正在汇总日志…
          </p>
        ) : overview.isError ? (
          <p role="alert" className="py-12 text-center text-sm">
            {logError(overview.error)} <Button size="sm" variant="link" onClick={() => overview.refetch()}>重试</Button>
          </p>
        ) : (
          <>
            {overview.data.damaged > 0 && <p role="alert" className="text-xs text-amber-600">已跳过 {overview.data.damaged} 个受损片段，结果可能不完整</p>}
            <TabsContent value="overview">
              <LogOverviewPanel data={overview.data} onDay={showDay} disabled={busy} scope={scope} onScope={setScope} />
            </TabsContent>
            <TabsContent value="routes"><RouteTable data={overview.data} /></TabsContent>
            <TabsContent value="mcp">
              <MCPPanel data={overview.data} onDay={showDay} disabled={busy} />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}
