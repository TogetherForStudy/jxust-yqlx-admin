import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createOrganization,
  deleteOrganization,
  getOrganization,
  listOrganizations,
  updateOrganization,
  type OrganizationPayload,
} from "@/api/organizations";
import { AdminList, AdminSearchInput } from "@/components/admin-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import {
  Building2,
  Eye,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { Organization } from "@/types/api";

const PAGE_SIZE = 10;

const EMPTY_FILTERS = {
  query: "",
  organization_type: "",
  affiliation: "",
  campus: "",
};

const EMPTY_FORM: OrganizationFormValues = {
  name: "",
  organization_type: "",
  affiliation: "",
  campus: "",
  introduction: "",
  contact: "",
};

const FIELD_LABELS: Record<keyof OrganizationFormValues, string> = {
  name: "组织名称",
  organization_type: "组织类型",
  affiliation: "组织所属",
  campus: "校区",
  introduction: "组织介绍",
  contact: "联系方式",
};

type FilterState = typeof EMPTY_FILTERS;

type OrganizationFormValues = {
  name: string;
  organization_type: string;
  affiliation: string;
  campus: string;
  introduction: string;
  contact: string;
};

export default function OrganizationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [draftFilters, setDraftFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);

  const organizations = useQuery({
    queryKey: ["organizations", page, filters],
    queryFn: () =>
      listOrganizations({
        page,
        page_size: PAGE_SIZE,
        query: filters.query || undefined,
        organization_type: filters.organization_type || undefined,
        affiliation: filters.affiliation || undefined,
        campus: filters.campus || undefined,
      }),
  });

  const deleteMut = useMutation({
    mutationFn: deleteOrganization,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      toast.success("组织已删除");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleSubmitFilters = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setFilters(normalizeFilters(draftFilters));
  };

  const handleResetFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center gap-2 p-0.5">
        <form className="contents" onSubmit={handleSubmitFilters}>
          <div className="min-w-0 flex-1 @4xl:w-56 @4xl:flex-none">
            <AdminSearchInput
              value={draftFilters.query}
              onChange={(event) => setDraftFilters((current) => ({ ...current, query: event.target.value }))}
              placeholder="搜索名称、介绍、联系方式"
            />
          </div>
          <div className="order-last flex w-full flex-wrap items-center gap-2 @4xl:order-none @4xl:w-auto">
            <div className="grid w-full grid-cols-3 gap-2 @md:w-80">
              <Input
                value={draftFilters.organization_type}
                onChange={(event) =>
                  setDraftFilters((current) => ({ ...current, organization_type: event.target.value }))
                }
                placeholder="组织类型"
                className="h-8 px-2 text-sm"
              />
              <Input
                value={draftFilters.affiliation}
                onChange={(event) => setDraftFilters((current) => ({ ...current, affiliation: event.target.value }))}
                placeholder="组织所属"
                className="h-8 px-2 text-sm"
              />
              <Input
                value={draftFilters.campus}
                onChange={(event) => setDraftFilters((current) => ({ ...current, campus: event.target.value }))}
                placeholder="校区"
                className="h-8 px-2 text-sm"
              />
            </div>
            <Button type="submit" size="sm" variant="outline">查询</Button>
            <Button type="button" size="sm" variant="ghost" onClick={handleResetFilters}>重置</Button>
          </div>
        </form>
        <CreateOrganizationDialog />
      </div>

      <AdminList
        query={organizations}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        emptyText="暂无组织数据"
      >
        {(item) => (
          <>
            <span className="w-12 shrink-0 text-center font-mono text-xs text-muted-foreground">#{item.id}</span>
            <div className="flex min-w-0 flex-1 flex-col gap-1 @3xl:flex-row @3xl:items-center @3xl:gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate text-sm font-medium" title={item.name}>{item.name}</span>
                {item.introduction && (
                  <span className="hidden min-w-0 flex-1 truncate text-xs text-muted-foreground @5xl:block" title={item.introduction}>
                    {item.introduction}
                  </span>
                )}
              </div>
              <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground @3xl:flex-1">
                <Badge variant="secondary" className="h-4 max-w-24 px-1.5 py-0 text-[10px]">
                  <span className="truncate">{item.organization_type || "未填写"}</span>
                </Badge>
                <span className="min-w-0 flex-1 truncate" title={item.affiliation}>{item.affiliation || "-"}</span>
                <Badge variant="outline" className="h-4 max-w-20 px-1.5 py-0 text-[10px]">
                  <span className="truncate">{item.campus || "未填写"}</span>
                </Badge>
              </div>
              <span className="hidden w-28 truncate text-xs text-muted-foreground @3xl:block" title={item.contact}>
                {item.contact || "-"}
              </span>
              <span className="hidden w-20 text-right text-xs text-muted-foreground @3xl:block">
                {formatDateTime(item.created_at, "date")}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <OrganizationDetailDialog item={item} />
              <EditOrganizationDialog item={item} />
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 text-destructive hover:text-destructive"
                    title="删除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>确认删除组织</AlertDialogTitle>
                    <AlertDialogDescription>
                      确定要删除“{item.name}”吗？此操作不可撤销。
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      onClick={() => deleteMut.mutate(item.id)}
                      disabled={deleteMut.isPending}
                    >
                      删除
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </>
        )}
      </AdminList>
    </div>
  );
}

function CreateOrganizationDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<OrganizationFormValues>(EMPTY_FORM);

  const createMut = useMutation({
    mutationFn: (payload: OrganizationPayload) => createOrganization(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      setOpen(false);
      setForm(EMPTY_FORM);
      toast.success("组织已创建");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleSubmit = () => {
    const payload = buildCreatePayload(form);
    if (!payload.name) {
      toast.error("请输入组织名称");
      return;
    }
    createMut.mutate(payload);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setForm(EMPTY_FORM);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" className="ml-auto h-8 gap-1 text-sm">
          <Plus className="h-3.5 w-3.5" />
          新建组织
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>新建组织</DialogTitle>
          <DialogDescription>创建后可继续在列表中查看详情或编辑。</DialogDescription>
        </DialogHeader>
        <OrganizationFormFields form={form} onChange={setForm} />
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={createMut.isPending}>
            创建
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditOrganizationDialog({ item }: { item: Organization }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<OrganizationFormValues>(() => mapOrganizationToForm(item));

  const updateMut = useMutation({
    mutationFn: (payload: Partial<OrganizationPayload>) => updateOrganization(item.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["organization-detail", item.id] });
      setOpen(false);
      toast.success("组织已更新");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleSubmit = () => {
    const payload = buildUpdatePayload(item, form);
    if ("error" in payload) {
      toast.error(payload.error);
      return;
    }
    if (Object.keys(payload).length === 0) {
      toast.error("请至少修改一个字段");
      return;
    }
    updateMut.mutate(payload);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) setForm(mapOrganizationToForm(item));
        setOpen(nextOpen);
      }}
    >
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" className="h-6 w-6" title="编辑">
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>编辑组织</DialogTitle>
          <DialogDescription>仅会提交有变化的字段，避免空字符串更新。</DialogDescription>
        </DialogHeader>
        <OrganizationFormFields form={form} onChange={setForm} />
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={updateMut.isPending}>
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OrganizationDetailDialog({ item }: { item: Organization }) {
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["organization-detail", item.id],
    queryFn: () => getOrganization(item.id),
    enabled: open,
  });

  const detail = data ?? item;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" className="h-6 w-6" title="详情">
          <Eye className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{detail.name}</DialogTitle>
          <DialogDescription>组织详情信息</DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">加载中...</p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              <DetailField icon={Building2} label="组织名称" value={detail.name} />
              <DetailField icon={Users} label="组织类型" value={detail.organization_type || "-"} />
              <DetailField icon={Shield} label="组织所属" value={detail.affiliation || "-"} />
              <DetailField icon={MapPin} label="校区" value={detail.campus || "-"} />
              <DetailField icon={Phone} label="联系方式" value={detail.contact || "-"} />
              <DetailField icon={Eye} label="创建时间" value={formatDateTime(detail.created_at)} />
            </div>
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">组织介绍</p>
              <p className="whitespace-pre-wrap wrap-break-word text-sm text-muted-foreground">
                {detail.introduction || "暂无介绍"}
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function OrganizationFormFields({
  form,
  onChange,
}: {
  form: OrganizationFormValues;
  onChange: React.Dispatch<React.SetStateAction<OrganizationFormValues>>;
}) {
  return (
    <div className="grid gap-4 py-1">
      <div className="grid gap-4 md:grid-cols-2">
        <FormItem label="组织名称" value={form.name} onChange={(value) => onChange((current) => ({ ...current, name: value }))} />
        <FormItem
          label="组织类型"
          value={form.organization_type}
          onChange={(value) => onChange((current) => ({ ...current, organization_type: value }))}
        />
        <FormItem
          label="组织所属"
          value={form.affiliation}
          onChange={(value) => onChange((current) => ({ ...current, affiliation: value }))}
        />
        <FormItem label="校区" value={form.campus} onChange={(value) => onChange((current) => ({ ...current, campus: value }))} />
        <FormItem
          label="联系方式"
          value={form.contact}
          onChange={(value) => onChange((current) => ({ ...current, contact: value }))}
          className="md:col-span-2"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="organization-introduction">组织介绍</Label>
        <Textarea
          id="organization-introduction"
          value={form.introduction}
          onChange={(event) => onChange((current) => ({ ...current, introduction: event.target.value }))}
          placeholder="请输入组织介绍"
          className="min-h-28"
        />
      </div>
    </div>
  );
}

function FormItem({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={`space-y-2 ${className ?? ""}`.trim()}>
      <Label>{label}</Label>
      <Input value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function DetailField({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border px-3 py-2.5">
      <div className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <p className="wrap-break-word text-sm font-medium">{value}</p>
    </div>
  );
}

function normalizeFilters(filters: FilterState): FilterState {
  return {
    query: filters.query.trim(),
    organization_type: filters.organization_type.trim(),
    affiliation: filters.affiliation.trim(),
    campus: filters.campus.trim(),
  };
}

function mapOrganizationToForm(item: Organization): OrganizationFormValues {
  return {
    name: item.name || "",
    organization_type: item.organization_type || "",
    affiliation: item.affiliation || "",
    campus: item.campus || "",
    introduction: item.introduction || "",
    contact: item.contact || "",
  };
}

function buildCreatePayload(form: OrganizationFormValues): OrganizationPayload {
  const normalized = normalizeForm(form);

  return {
    name: normalized.name,
    ...(normalized.organization_type ? { organization_type: normalized.organization_type } : {}),
    ...(normalized.affiliation ? { affiliation: normalized.affiliation } : {}),
    ...(normalized.campus ? { campus: normalized.campus } : {}),
    ...(normalized.introduction ? { introduction: normalized.introduction } : {}),
    ...(normalized.contact ? { contact: normalized.contact } : {}),
  };
}

function buildUpdatePayload(item: Organization, form: OrganizationFormValues) {
  const normalized = normalizeForm(form);
  const original = normalizeForm(mapOrganizationToForm(item));
  const payload: Partial<OrganizationPayload> = {};

  for (const key of Object.keys(normalized) as Array<keyof OrganizationFormValues>) {
    if (normalized[key] === original[key]) {
      continue;
    }

    if (!normalized[key]) {
      return { error: `${FIELD_LABELS[key]}不能为空` };
    }

    payload[key] = normalized[key];
  }

  return payload;
}

function normalizeForm(form: OrganizationFormValues): OrganizationFormValues {
  return {
    name: form.name.trim(),
    organization_type: form.organization_type.trim(),
    affiliation: form.affiliation.trim(),
    campus: form.campus.trim(),
    introduction: form.introduction.trim(),
    contact: form.contact.trim(),
  };
}

function formatDateTime(value?: string, mode: "date" | "datetime" = "datetime") {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return mode === "date" ? date.toLocaleDateString() : date.toLocaleString();
}
