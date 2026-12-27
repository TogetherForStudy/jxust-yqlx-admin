import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { ApiError } from "@/api/client";
import { createMeal, listMeals, setMealStatus, updateMeal } from "@/api/meals";
import type { Meal, MealInput } from "@/api/meals";
import { MealTip } from "@/components/meal-tip";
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
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

const campuses = ["三江东园", "三江西园", "红旗校区", "南昌校区"];
const pageSize = 20;

export default function MealsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [campus, setCampus] = useState("all");
  const [status, setStatus] = useState("all");
  const [supper, setSupper] = useState("all");
  const [query, setQuery] = useState("");
  const filters = {
    page,
    size: pageSize,
    campus: campus === "all" ? undefined : campus,
    enabled: status === "all" ? undefined : status === "enabled",
    supper_available: supper === "all" ? undefined : supper === "available",
    q: query || undefined,
  };
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["meals", filters],
    queryFn: () => listMeals(filters),
  });
  const changeStatus = useMutation({
    mutationFn: setMealStatus,
    onSuccess: async (changes) => {
      const filtered = "supper_available" in changes ? supper !== "all" : status !== "all";
      if (filtered && data?.data.length === 1 && page > 1) setPage(page - 1);
      if ("supper_available" in changes) {
        toast.success(changes.supper_available ? "已开启夜宵供应" : "已关闭夜宵供应");
      } else {
        toast.success(changes.enabled ? "已上架" : "已下架");
      }
      await queryClient.invalidateQueries({ queryKey: ["meals"] });
    },
    onError: (err) => toast.error(err.message),
  });
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={campus} onValueChange={(value) => { setCampus(value); setPage(1); }}>
          <SelectTrigger aria-label="筛选校区"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部校区</SelectItem>
            {campuses.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
          <SelectTrigger aria-label="筛选状态"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="enabled">已上架</SelectItem>
            <SelectItem value="disabled">已下架</SelectItem>
          </SelectContent>
        </Select>
        <Select value={supper} onValueChange={(value) => { setSupper(value); setPage(1); }}>
          <SelectTrigger aria-label="筛选夜宵供应"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部夜宵状态</SelectItem>
            <SelectItem value="available">供应夜宵</SelectItem>
            <SelectItem value="unavailable">不供应夜宵</SelectItem>
          </SelectContent>
        </Select>
        <form className="flex gap-2" onSubmit={(event) => {
          event.preventDefault();
          setQuery(String(new FormData(event.currentTarget).get("query")).trim());
          setPage(1);
        }}>
          <Input type="search" name="query" placeholder="搜索菜名、店名或地点" maxLength={100}
            onChange={(event) => { if (!event.target.value) { setQuery(""); setPage(1); } }} />
          <Button type="submit" variant="outline" size="icon" aria-label="搜索"><Search /></Button>
        </form>
        <div className="ml-auto"><MealDialog campus={filters.campus} /></div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="pl-4">菜品或店铺</TableHead>
              <TableHead>校区</TableHead>
              <TableHead>店名或地点</TableHead>
              <TableHead className="text-right">好吃</TableHead>
              <TableHead className="text-right" aria-sort="descending">不好吃<ArrowDown className="inline size-3" /></TableHead>
              <TableHead className="text-center">夜宵供应</TableHead>
              <TableHead className="text-center">状态</TableHead>
              <TableHead className="pr-4 text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.data.map((meal) => (
              <TableRow key={meal.id}>
                <TableCell className="min-w-48 max-w-sm pl-4 whitespace-normal wrap-anywhere">
                  <span className="font-medium">{meal.name}</span>
                  <span className="ml-2 text-xs tabular-nums text-muted-foreground">#{meal.id}</span>
                  <MealTip text={meal.tip} />
                </TableCell>
                <TableCell>{meal.campus}</TableCell>
                <TableCell className="min-w-32 max-w-xs whitespace-normal wrap-anywhere text-muted-foreground">{meal.location || "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{meal.likes}</TableCell>
                <TableCell className="text-right tabular-nums">
                  <span className={meal.dislikes > 0 ? "text-destructive font-medium" : ""}>{meal.dislikes}</span>
                </TableCell>
                <TableCell className="text-center">
                  <Switch
                    aria-label={`${meal.name} #${meal.id} 夜宵供应`}
                    checked={meal.supper_available}
                    disabled={changeStatus.isPending}
                    onCheckedChange={(available) => changeStatus.mutate({ id: meal.id, supper_available: available })}
                  />
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant={meal.enabled ? "default" : "secondary"}>{meal.enabled ? "已上架" : "已下架"}</Badge>
                </TableCell>
                <TableCell className="pr-4 text-right">
                  <div className="flex justify-end gap-2">
                    <MealDialog meal={meal} />
                    <Button variant="outline" size="sm" disabled={changeStatus.isPending}
                      onClick={() => changeStatus.mutate({ id: meal.id, enabled: !meal.enabled })}>
                      {meal.enabled ? "下架" : "上架"}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {error && <div className="p-6 text-center text-sm">{error.message}<Button variant="link" onClick={() => refetch()}>重试</Button></div>}
        {isLoading && <p className="p-6 text-center text-sm text-muted-foreground">加载中…</p>}
        {data?.total === 0 && <p className="p-6 text-center text-sm text-muted-foreground">没有符合条件的菜品</p>}
      </div>
      {data && (
        <div className="flex items-center gap-2">
          <span className="mr-auto text-xs text-muted-foreground">共 {data.total} 条 · 第 {page}/{totalPages} 页</span>
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</Button>
          <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>下一页</Button>
        </div>
      )}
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
        {isEditing
          ? <Button variant="outline" size="sm">修改</Button>
          : <Button><Plus />新增菜品</Button>}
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
