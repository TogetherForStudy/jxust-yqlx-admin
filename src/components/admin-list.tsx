import { useEffect, type ComponentProps, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PaginatedResult } from "@/types/api";

export function AdminSearchInput(props: ComponentProps<typeof Input>) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input className="h-8 pl-7 text-sm" {...props} />
    </div>
  );
}

interface AdminListProps<T> {
  query: UseQueryResult<PaginatedResult<T>>;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  emptyText: string;
  children: (item: T) => ReactNode;
}

export function AdminList<T extends { id: number }>({
  query, page, pageSize, onPageChange, emptyText, children,
}: AdminListProps<T>) {
  const { data, isLoading, isFetching, error, refetch } = query;
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // 编辑或删除后，末页可能已没有符合筛选条件的记录。
  useEffect(() => {
    if (data && !isFetching && page > totalPages) onPageChange(totalPages);
  }, [data, isFetching, page, totalPages, onPageChange]);

  if (isLoading) {
    return <p className="grid min-h-0 flex-1 place-items-center text-sm text-muted-foreground">加载中...</p>;
  }

  return (
    <>
      <ul className="admin-list-scroll @container min-h-0 flex-1 divide-y overflow-y-auto rounded-lg border [--admin-list-min-width:0]">
        {error && (
          <li className="py-4 text-center text-sm text-destructive">
            {error.message}
            <Button variant="link" size="sm" onClick={() => refetch()}>重试</Button>
          </li>
        )}
        {data?.data?.map((item) => (
          <li key={item.id} className="flex items-center gap-2 px-2.5 py-1.5 transition-colors hover:bg-muted/50">
            {children(item)}
          </li>
        ))}
        {!error && !data?.data?.length && (
          <li className="py-8 text-center text-sm text-muted-foreground">{emptyText}</li>
        )}
      </ul>
      {totalPages > 1 && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">共 {total} 条 · 第 {page}/{totalPages} 页</p>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" className="px-2" disabled={page <= 1} onClick={() => onPageChange(1)}>
              首页
            </Button>
            <Button size="sm" variant="outline" className="px-2" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              上一页
            </Button>
            <Button size="sm" variant="outline" className="px-2" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
              下一页
            </Button>
            <Button size="sm" variant="outline" className="px-2" disabled={page >= totalPages} onClick={() => onPageChange(totalPages)}>
              末页
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
