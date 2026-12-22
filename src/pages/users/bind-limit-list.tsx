import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listBindLimitRecords, resetUserBindCount } from "@/api/users";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Clock, Eye, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";

const PAGE_SIZE = 20;

interface BindLimitListProps {
  onViewUser: (userId: number) => void;
}

export default function BindLimitList({ onViewUser }: BindLimitListProps) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [keyword, setKeyword] = useState("");

  const { data, isLoading, isFetching, isPlaceholderData } = useQuery({
    queryKey: ["bind-limit-records", page, keyword],
    queryFn: () =>
      listBindLimitRecords({
        page,
        page_size: PAGE_SIZE,
        keyword: keyword || undefined,
      }),
    placeholderData: (previousData) => previousData,
  });

  const resetMut = useMutation({
    mutationFn: (userId: number) => resetUserBindCount(userId),
    onSuccess: () => {
      toast.success("课表绑定次数已重置");
      queryClient.invalidateQueries({ queryKey: ["bind-limit-records"] });
      queryClient.invalidateQueries({ queryKey: ["admin-user"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const records = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // 重置后按服务端最新总数回退，翻页时保留的上一页数据不能用于校正页码。
  if (data && !isPlaceholderData && page > totalPages) {
    setPage(totalPages);
  }

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(1);
    setKeyword(searchInput.trim());
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      <form onSubmit={handleSearch} className="flex items-center gap-2">
        <Input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="学号 / 姓名 / 昵称 / 班级 / 用户 ID"
          className="h-8 max-w-sm text-sm"
        />
        <Button type="submit" size="sm" variant="outline" className="h-8 gap-1" disabled={isLoading}>
          <Search className="h-3.5 w-3.5" />
          搜索
        </Button>
        <span className="hidden text-xs text-muted-foreground md:inline">近 7 天触发绑定上限的待处理账号</span>
      </form>

      <div className="admin-list-scroll relative min-h-0 flex-1 overflow-y-auto rounded-lg border divide-y">
        {isFetching && (
          <div className="pointer-events-none sticky top-0 z-10 flex justify-center bg-background/80 py-2 text-xs text-muted-foreground backdrop-blur-sm [--admin-list-min-width:0]">
            加载中...
          </div>
        )}

        {records.map((record) => (
          <div
            key={record.user_id}
            className="flex items-center gap-2 px-2.5 py-1.5 transition-colors hover:bg-muted/50 group [--admin-list-min-width:20rem]"
          >
            <span className="w-14 shrink-0 text-center font-mono text-xs text-muted-foreground">
              #{record.user_id}
            </span>
            <span className="hidden w-24 shrink-0 truncate font-mono text-sm md:block">
              {record.student_id || "-"}
            </span>
            <span className="hidden w-28 shrink-0 truncate text-sm font-medium md:block">{record.real_name || "-"}</span>
            <span className="hidden w-24 shrink-0 truncate text-xs text-muted-foreground lg:block">
              {record.nickname || "-"}
            </span>
            <span className="hidden min-w-0 flex-1 truncate text-sm md:block">{record.class_id || "-"}</span>
            <span className="flex-1 md:hidden" />
            <span className="hidden w-12 shrink-0 justify-center md:flex">
              <Badge variant="destructive" className="h-4 px-1.5 py-0 text-[10px]">
                {record.bind_count}
              </Badge>
            </span>
            <span className="hidden w-32 shrink-0 items-center justify-end gap-0.5 text-[10px] text-muted-foreground md:flex">
              <Clock className="h-3 w-3" />
              {record.last_triggered_at ? new Date(record.last_triggered_at).toLocaleString() : "-"}
            </span>
            <div className="flex shrink-0 items-center justify-end gap-0.5">
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6"
                title="查看用户"
                onClick={() => onViewUser(record.user_id)}
              >
                <Eye className="h-3.5 w-3.5" />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 text-destructive hover:text-destructive"
                    title="重置绑定次数"
                    disabled={resetMut.isPending}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>确认重置该账号的绑定次数？</AlertDialogTitle>
                    <AlertDialogDescription>
                      用户 #{record.user_id}（{record.student_id || record.nickname || "未设置学号"}）
                      的课表绑定次数将清零，可重新绑定 2 次。
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => resetMut.mutate(record.user_id)}
                      disabled={resetMut.isPending}
                    >
                      确认重置
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        ))}

        {!isLoading && records.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground [--admin-list-min-width:0]">
            近 7 天没有账号触发绑定上限
          </p>
        )}
        {isLoading && records.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground [--admin-list-min-width:0]">加载中...</p>
        )}
      </div>

      {total > PAGE_SIZE && (
        <div className="flex shrink-0 items-center justify-between">
          <p className="text-xs text-muted-foreground">
            共 {total} 条 · 第 {page}/{totalPages} 页
          </p>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" className="h-8 px-2 text-sm" disabled={page <= 1} onClick={() => setPage(1)}>
              首页
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2 text-sm"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              上一页
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2 text-sm"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              下一页
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2 text-sm"
              disabled={page >= totalPages}
              onClick={() => setPage(totalPages)}
            >
              末页
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
