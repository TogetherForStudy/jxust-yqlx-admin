import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteImage, listImages, updateImage, uploadImage } from "@/api/images";
import { AdminList, AdminSearchInput } from "@/components/admin-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ManagedImage } from "@/types/api";

const PAGE_SIZE = 20;

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

async function copyText(text: string, ok: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(ok);
  } catch {
    toast.error("复制失败");
  }
}

export default function ImagesPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const images = useQuery({
    queryKey: ["images", page, appliedQuery],
    queryFn: () => listImages({ page, size: PAGE_SIZE, q: appliedQuery || undefined }),
  });

  const uploadMut = useMutation({
    mutationFn: () => {
      if (!file) {
        return Promise.reject(new Error("请选择图片"));
      }
      return uploadImage(file, note);
    },
    onSuccess: (img) => {
      qc.invalidateQueries({ queryKey: ["images"] });
      setUploadOpen(false);
      setNote("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      toast.success("已上传，文件名已复制");
      void copyText(img.filename, "已复制文件名，可直接填到系统配置");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: deleteImage,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["images"] });
      toast.success("已删除");
    },
    onError: (e) => toast.error(e.message),
  });

  const applySearch = () => {
    setPage(1);
    setAppliedQuery(query.trim());
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 p-0.5">
        <form
          className="flex min-w-0 max-w-80 flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            applySearch();
          }}
        >
          <AdminSearchInput
            placeholder="搜索文件名 / 原名 / 备注"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button type="submit" size="sm" variant="outline" className="h-8">
            搜索
          </Button>
        </form>
        <Dialog
          open={uploadOpen}
          onOpenChange={(open) => {
            setUploadOpen(open);
            if (!open) {
              setFile(null);
              setNote("");
              if (fileRef.current) fileRef.current.value = "";
            }
          }}
        >
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1">
              <Plus className="size-3.5" />
              上传
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>上传图片</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>文件</Label>
                <Input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="h-9 cursor-pointer"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <p className="text-xs text-muted-foreground">jpeg / png / webp / gif，最大 5MB。上传后文件名可填到系统配置。</p>
              </div>
              <div className="space-y-1">
                <Label>备注（可选）</Label>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如：首页 banner" />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => uploadMut.mutate()} disabled={uploadMut.isPending || !file}>
                {uploadMut.isPending ? "上传中..." : "上传"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <AdminList
        query={images}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        emptyText="暂无图片"
      >
        {(image) => <ImageRow image={image} onDelete={() => deleteMut.mutate(image.id)} />}
      </AdminList>
    </div>
  );
}

function ImageRow({ image, onDelete }: { image: ManagedImage; onDelete: () => void }) {
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [note, setNote] = useState(image.note);
  const [preview, setPreview] = useState(false);

  const editMut = useMutation({
    mutationFn: () => updateImage(image.id, { note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["images"] });
      setEditOpen(false);
      toast.success("已更新");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <>
      <button
        type="button"
        className="h-9 w-16 shrink-0 overflow-hidden rounded bg-muted"
        onClick={() => setPreview(true)}
        title="预览"
      >
        <img src={image.signed_url || image.url} alt={image.original_name || image.filename} className="size-full object-cover" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-xs text-muted-foreground @2xl:flex-row @2xl:items-center @2xl:gap-3">
        <span className="truncate font-mono text-foreground @2xl:flex-1" title={image.filename}>
          {image.filename}
        </span>
        <span className="truncate @2xl:flex-1" title={image.note || image.original_name}>
          {image.note || image.original_name || "无备注"}
        </span>
        <div className="flex shrink-0 gap-2 tabular-nums @2xl:gap-4">
          <span className="@2xl:w-20 @2xl:text-right">{formatBytes(image.size)}</span>
          <span className="@2xl:w-20 @2xl:text-right">{new Date(image.created_at).toLocaleDateString()}</span>
        </div>
      </div>
      <div className="flex items-center shrink-0 gap-0.5">
        <Button size="icon" variant="ghost" className="h-6 w-6" title="复制文件名" onClick={() => copyText(image.filename, "已复制文件名")}>
          <Copy className="h-3.5 w-3.5" />
        </Button>
        <Dialog
          open={editOpen}
          onOpenChange={(open) => {
            setEditOpen(open);
            if (open) setNote(image.note);
          }}
        >
          <DialogTrigger asChild>
            <Button size="icon" variant="ghost" className="h-6 w-6" title="备注">
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>编辑备注</DialogTitle>
            </DialogHeader>
            <div className="space-y-1">
              <Label>备注</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
              <p className="font-mono text-[10px] break-all text-muted-foreground">{image.filename}</p>
            </div>
            <DialogFooter>
              <Button onClick={() => editMut.mutate()} disabled={editMut.isPending}>
                保存
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive hover:text-destructive" title="删除">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认删除</AlertDialogTitle>
              <AlertDialogDescription>
                删除后系统配置里如果还填着「{image.filename}」，对应图片会打不开。此操作不可撤销。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onDelete}>
                删除
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="truncate text-sm">{image.original_name || image.filename}</DialogTitle>
          </DialogHeader>
          <img src={image.signed_url || image.url} alt="" className="max-h-[70vh] w-full rounded-md object-contain" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="h-8" onClick={() => copyText(image.filename, "已复制文件名")}>
              复制文件名
            </Button>
            <Button size="sm" variant="outline" className="h-8" onClick={() => copyText(image.url, "已复制 URL")}>
              复制 URL
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
