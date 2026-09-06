import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createNotification,
  getNotification,
  listCategories,
  updateNotification,
} from "@/api/notifications";
import { listImages } from "@/api/images";
import { MarkdownEditor } from "@/components/markdown-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, ImageIcon } from "lucide-react";
import { countMarkdownImages } from "@/lib/markdown-images";
import type { ManagedImage } from "@/types/api";

const MAX_CHARS = 50000;
const MAX_IMAGES = 20;

export default function NotificationEditorPage() {
  const { id } = useParams();
  const editingId = id ? Number(id) : 0;
  const isEdit = editingId > 0;
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedCats, setSelectedCats] = useState<number[]>([]);
  const [initialized, setInitialized] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: listCategories,
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["notification-detail", editingId],
    queryFn: () => getNotification(editingId),
    enabled: isEdit,
  });

  if (isEdit && detail && !initialized) {
    setTitle(detail.title);
    setContent(detail.content);
    setSelectedCats(detail.categories?.map((c) => c.id) ?? []);
    setInitialized(true);
  }

  const imageCount = useMemo(() => countMarkdownImages(content), [content]);
  const charCount = [...content].length;

  const saveMut = useMutation({
    mutationFn: () => {
      if (isEdit) {
        return updateNotification(editingId, { title, content, categories: selectedCats });
      }
      return createNotification({ title, content, categories: selectedCats });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["notification-stats"] });
      if (isEdit) {
        qc.invalidateQueries({ queryKey: ["notification-detail", editingId] });
      }
      toast.success(isEdit ? "已保存" : "已创建草稿");
      navigate("/notifications");
    },
    onError: (e) => toast.error(e.message),
  });

  const canSave =
    title.trim().length > 0 &&
    content.trim().length > 0 &&
    selectedCats.length > 0 &&
    charCount <= MAX_CHARS &&
    imageCount <= MAX_IMAGES &&
    !saveMut.isPending &&
    (!isEdit || !detailLoading);

  const insertImage = (img: ManagedImage) => {
    const snippet = `![${img.original_name || img.filename}](${img.path})\n`;
    setContent((prev) => (prev ? `${prev.trimEnd()}\n\n${snippet}` : snippet));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild size="sm" variant="ghost" className="h-8 px-2">
            <Link to="/notifications">
              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
              返回
            </Link>
          </Button>
          <h2 className="truncate text-sm font-medium">{isEdit ? "编辑通知" : "新建通知"}</h2>
        </div>
        <Button size="sm" className="h-8" disabled={!canSave} onClick={() => saveMut.mutate()}>
          {saveMut.isPending ? "保存中..." : isEdit ? "保存" : "创建草稿"}
        </Button>
      </div>

      {isEdit && detailLoading && !initialized ? (
        <p className="text-xs text-muted-foreground">加载中...</p>
      ) : (
        <>
          <div className="grid shrink-0 gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <Label>标题</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
            </div>
            <div className="space-y-1">
              <Label>分类</Label>
              <div className="flex min-h-9 flex-wrap items-center gap-1.5">
                {categories?.map((c) => (
                  <Badge
                    key={c.id}
                    variant={selectedCats.includes(c.id) ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() =>
                      setSelectedCats((prev) =>
                        prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id],
                      )
                    }
                  >
                    {c.name}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 text-xs text-muted-foreground">
            <LibraryPicker onPick={insertImage} />
            <span>
              {charCount}/{MAX_CHARS} 字 · {imageCount}/{MAX_IMAGES} 图
            </span>
          </div>

          <div className="flex min-h-0 flex-1 flex-col">
            <MarkdownEditor value={content} onChange={setContent} />
          </div>
        </>
      )}
    </div>
  );
}

function LibraryPicker({ onPick }: { onPick: (img: ManagedImage) => void }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ["images", page, ""],
    queryFn: () => listImages({ page, size: 12 }),
    enabled: open,
  });
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 12));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="h-7">
          <ImageIcon className="mr-1 h-3.5 w-3.5" />
          从图库插入
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>选择图片</DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <p className="py-6 text-center text-xs text-muted-foreground">加载中...</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {data?.data?.map((img) => (
              <button
                key={img.id}
                type="button"
                className="overflow-hidden rounded-md border text-left hover:border-primary"
                onClick={() => {
                  onPick(img);
                  setOpen(false);
                }}
              >
                <img src={img.signed_url || img.url} alt="" className="aspect-video w-full object-cover" />
                <p className="truncate px-1.5 py-1 text-[10px] text-muted-foreground">{img.note || img.original_name}</p>
              </button>
            ))}
          </div>
        )}
        {totalPages > 1 && (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="outline" className="h-7" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              上一页
            </Button>
            <Button size="sm" variant="outline" className="h-7" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              下一页
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
