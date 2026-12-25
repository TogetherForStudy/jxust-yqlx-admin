import { useQuery } from "@tanstack/react-query";
import { ThumbsDown, ThumbsUp, Utensils } from "lucide-react";
import { getMealStats } from "@/api/stats";
import { useMealTips } from "@/hooks/use-meal-tips";
import { MealTip, MealTipsError } from "@/components/meal-tip";
import { Button } from "@/components/ui/button";
import type { MealRankingItem, MealStatsResponse } from "@/types/api";

export function MealStatsPanel() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["meals", "stats"],
    queryFn: getMealStats,
  });
  const tips = useMealTips();

  return (
    <section aria-label="今天吃什么" className="space-y-2">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold">
        <Utensils className="size-4 text-amber-500" />今天吃什么
      </h2>
      {tips.isError && <MealTipsError onRetry={() => tips.refetch()} />}
      {isPending ? (
        <p className="text-xs text-muted-foreground">加载中…</p>
      ) : isError ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          统计加载失败
          <Button variant="link" size="sm" onClick={() => refetch()}>重试</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <DailyMealUsers days={data.daily_users} />
          <MealRanking rating="好吃" items={data.top_likes} tips={tips.data} />
          <MealRanking rating="不好吃" items={data.top_dislikes} tips={tips.data} />
        </div>
      )}
    </section>
  );
}

function DailyMealUsers({ days }: { days: MealStatsResponse["daily_users"] }) {
  const peak = Math.max(1, ...days.map((day) => day.user_count));
  return (
    <div className="min-w-0 rounded-lg border md:col-span-2 lg:col-span-1">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="text-sm font-medium">每日使用人数</h3>
        <span className="text-xs text-muted-foreground">近 30 天 · 北京时间</span>
      </div>
      <ul aria-label="每日使用人数" className="scrollbar-hidden max-h-60 overflow-y-auto px-3 py-2 text-xs tabular-nums">
        {days.map(({ date, user_count }, index) => (
          <li key={date} className="flex h-7 items-center gap-3">
            <time dateTime={date} title={date} className="w-11 shrink-0 text-muted-foreground">
              {index === 0 ? "今天" : date.slice(5)}
            </time>
            <div className="h-1.5 flex-1 rounded-full bg-muted">
              <div className="h-full rounded-full bg-sky-500" style={{ width: `${user_count / peak * 100}%` }} />
            </div>
            <span className="min-w-12 text-right font-medium">{user_count} 人</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MealRanking({ rating, items, tips }: {
  rating: "好吃" | "不好吃";
  items: MealRankingItem[];
  tips?: Record<string, string>;
}) {
  const Icon = rating === "好吃" ? ThumbsUp : ThumbsDown;
  const color = rating === "好吃" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";
  return (
    <div className="flex min-w-0 flex-col rounded-lg border">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <Icon className={`size-4 ${color}`} />{rating} Top 30
        </h3>
        <span className="text-xs text-muted-foreground">累计票数</span>
      </div>
      {items.length === 0 ? (
        <p className="grid flex-1 place-items-center py-6 text-xs text-muted-foreground">暂无投票</p>
      ) : (
        <ol aria-label={`${rating}排行`} className="scrollbar-hidden max-h-60 divide-y overflow-y-auto">
          {items.map((item, index) => (
            <li key={item.id} className="flex min-h-12 items-center gap-2 px-3 py-1.5 text-xs tabular-nums hover:bg-muted/50">
              <span className={`w-5 shrink-0 text-center font-bold ${index < 3 ? color : "text-muted-foreground"}`}>{index + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm" title={item.name}>{item.name}</span>
                  {!item.enabled && <span className="shrink-0 text-muted-foreground">已下架</span>}
                </div>
                <p className="truncate text-muted-foreground" title={item.location}>
                  {item.campus}{item.location && ` · ${item.location}`}
                </p>
                <MealTip text={tips?.[item.id]} />
              </div>
              <span className={`shrink-0 font-medium ${color}`}>{item.votes} 票</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
