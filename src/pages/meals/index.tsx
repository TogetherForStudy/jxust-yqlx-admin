import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Pencil, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { ApiError } from "@/api/client";
import { createMeal, listMeals, setMealStatus, updateMeal } from "@/api/meals";
import type { Meal, MealInput } from "@/api/meals";
import { MealTip } from "@/components/meal-tip";
import { AdminList, AdminSearchInput } from "@/components/admin-list";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const campuses = ["三江东园", "三江西园", "红旗校区", "南昌校区"];
const PAGE_SIZE = 20;
const filterTriggerClass = "gap-1 px-1.5 text-xs @sm:gap-2 @sm:px-2 @sm:text-sm";

export default function MealsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [campus, setCampus] = useState("all");
  const [status, setStatus] = useState("all");
  const [supper, setSupper] = useState("all");
  const [query, setQuery] = useState("");
  const filters = {
    page,
    size: PAGE_SIZE,
    campus: campus === "all" ? undefined : campus,
    enabled: status === "all" ? undefined : status === "enabled",
    supper_available: supper === "all" ? undefined : supper === "available",
    q: query || undefined,
  };
  const meals = useQuery({
    queryKey: ["meals", filters],
    queryFn: () => listMeals(filters),
  });
  const changeStatus = useMutation({
    mutationFn: setMealStatus,
    onSuccess: async (changes) => {
      if ("supper_available" in changes) {
        toast.success(changes.supper_available ? "已开启夜宵供应" : "已关闭夜宵供应");
      } else {
        toast.success(changes.enabled ? "已上架" : "已下架");
      }
      await queryClient.invalidateQueries({ queryKey: ["meals"] });
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center gap-2 p-0.5">
        <form
          className="flex min-w-0 flex-1 items-center gap-2 @2xl:max-w-72"
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(String(new FormData(event.currentTarget).get("query")).trim());
            setPage(1);
          }}
        >
          <AdminSearchInput
            type="search"
            name="query"
            placeholder="搜索菜名、店名或地点"
            maxLength={100}
            onChange={(event) => {
              if (!event.target.value) {
                setQuery("");
                setPage(1);
              }
            }}
          />
          <Button type="submit" size="sm" variant="outline">搜索</Button>
        </form>
        <div className="order-last flex w-full flex-wrap gap-2 @2xl:order-none @2xl:w-auto">
          <Select value={campus} onValueChange={(value) => { setCampus(value); setPage(1); }}>
            <SelectTrigger size="sm" className={filterTriggerClass} aria-label="筛选校区">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部校区</SelectItem>
              {campuses.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
            <SelectTrigger size="sm" className={filterTriggerClass} aria-label="筛选状态">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              <SelectItem value="enabled">已上架</SelectItem>
              <SelectItem value="disabled">已下架</SelectItem>
            </SelectContent>
          </Select>
          <Select value={supper} onValueChange={(value) => { setSupper(value); setPage(1); }}>
            <SelectTrigger size="sm" className={filterTriggerClass} aria-label="筛选夜宵供应">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部夜宵状态</SelectItem>
              <SelectItem value="available">供应夜宵</SelectItem>
              <SelectItem value="unavailable">不供应夜宵</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <MealDialog campus={filters.campus} />
      </div>
      <AdminList
        query={meals}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        emptyText="没有符合条件的菜品"
      >
        {(meal) => (
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-1 @2xl:flex-row @2xl:items-center @2xl:gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="w-12 shrink-0 text-center font-mono text-xs text-muted-foreground">#{meal.id}</span>
                <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{meal.name}</span>
                <Badge variant="outline" className="h-4 px-1.5 py-0 text-[10px]">{meal.campus}</Badge>
                <span className="min-w-0 flex-1 text-xs wrap-anywhere text-muted-foreground">{meal.location || "—"}</span>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground @2xl:gap-4">
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="flex min-w-10 items-center gap-1 @2xl:min-w-12 @2xl:justify-end" title="好吃">
                    <ThumbsUp className="size-3.5" />
                    <span className="sr-only">好吃</span>{meal.likes}
                  </span>
                  <span className="flex min-w-10 items-center gap-1 @2xl:min-w-12 @2xl:justify-end" title="不好吃（按票数降序）">
                    <ThumbsDown className="size-3.5" />
                    <span className="sr-only">不好吃</span>
                    <span className={meal.dislikes > 0 ? "font-medium text-destructive" : ""}>{meal.dislikes}</span>
                  </span>
                </div>
                <label className="flex shrink-0 items-center gap-1.5">
                  夜宵
                  <Switch
                    aria-label={`${meal.name} #${meal.id} 夜宵供应`}
                    checked={meal.supper_available}
                    disabled={changeStatus.isPending}
                    onCheckedChange={(available) => changeStatus.mutate({ id: meal.id, supper_available: available })}
                  />
                </label>
                <Badge variant={meal.enabled ? "default" : "secondary"} className="h-4 px-1.5 py-0 text-[10px]">
                  {meal.enabled ? "已上架" : "已下架"}
                </Badge>
                <div className="flex items-center gap-0.5 text-foreground">
                  <MealDialog meal={meal} />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    title={meal.enabled ? "下架" : "上架"}
                    disabled={changeStatus.isPending}
                    onClick={() => changeStatus.mutate({ id: meal.id, enabled: !meal.enabled })}
                  >
                    {meal.enabled ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </Button>
                </div>
              </div>
            </div>
            <div className="@2xl:pl-14">
              <MealTip text={meal.tip} />
            </div>
          </div>
        )}
      </AdminList>
    </div>
  );
}

function MealDialog({ campus, meal }: { campus?: string; meal?: Meal }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const isEditing = Boolean(meal);
  const initialCampus = meal?.campus ?? campus ?? "";
  const [selected, setSelected] = useState(initialCampus);
  const [supperAvailable, setSupperAvailable] = useState(meal?.supper_available ?? false);
  const save = useMutation({
    mutationFn: (input: MealInput) => meal ? updateMeal(meal.id, input) : createMeal(input),
    onSuccess: (saved) => {
      setOpen(false);
      toast.success(isEditing ? `已修改「${saved.name}」` : `已上架「${saved.name}」`);
      queryClient.invalidateQueries({ queryKey: ["meals"] });
    },
    onError: (err) => toast.error(err instanceof ApiError && err.statusCode === 10005
      ? "该校区和地点已有同名菜品" : err.message),
  });

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (save.isPending) return;
      if (next) {
        setSelected(initialCampus);
        setSupperAvailable(meal?.supper_available ?? false);
      }
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        {isEditing ? (
          <Button variant="ghost" size="icon" className="size-6" title="修改菜品">
            <Pencil className="size-3.5" />
          </Button>
        ) : (
          <Button size="sm" className="ml-auto gap-1"><Plus className="size-3.5" />新增菜品</Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{isEditing ? "修改菜品" : "新增菜品"}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const name = String(fields.get("name")).trim();
          if (!name) return toast.error("请输入菜名");
          save.mutate({
            campus: selected,
            name,
            location: String(fields.get("location")).trim(),
            tip: String(fields.get("tip")).trim(),
            supper_available: supperAvailable,
          });
        }}>
          <div className="space-y-2">
            <Label htmlFor="meal-campus">校区</Label>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger id="meal-campus" className="w-full"><SelectValue placeholder="选择校区" /></SelectTrigger>
              <SelectContent>
                {campuses.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="meal-name">菜名</Label>
            <Input id="meal-name" name="name" maxLength={64} defaultValue={meal?.name} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="meal-location">店名或地点（选填）</Label>
            <Input id="meal-location" name="location" maxLength={100} defaultValue={meal?.location}
              placeholder="例如 东区食堂二楼·朱家小馆" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="meal-tip">同学建议（选填）</Label>
            <Textarea id="meal-tip" name="tip" className="min-h-20" rows={3} defaultValue={meal?.tip} />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="meal-supper">夜宵供应</Label>
              <p className="text-xs text-muted-foreground">开启后，21:00 至次日 06:00 也会参与推荐</p>
            </div>
            <Switch id="meal-supper" checked={supperAvailable} onCheckedChange={setSupperAvailable} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!selected || save.isPending}>
              {isEditing ? "保存修改" : "保存并上架"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
