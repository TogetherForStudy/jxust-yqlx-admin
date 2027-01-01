import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createQuestion,
  createQuestionProject,
  deleteQuestion,
  deleteQuestionProject,
  getQuestion,
  listAdminQuestionProjects,
  listQuestions,
  updateQuestion,
  updateQuestionProject,
  type QuestionPayload,
  type QuestionProjectPayload,
} from "@/api/questions";
import { QuestionContent } from "@/components/question-content";
import {
  buildBlankLabels,
  detectSharedOptionPool,
  getQuestionChanges,
  getQuestionOptionEntries,
  summarizeQuestionContent,
  type BlankLabelInfo,
  type SharedOptionPool,
} from "@/lib/question-content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Check, ChevronDown, ChevronUp, Code2, Eye, EyeOff, Image as ImageIcon, Pencil, Plus, Search, Table2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { QuestionItem, QuestionProject } from "@/types/api";

const PROJECT_PAGE_SIZE = 10;
const QUESTION_PAGE_SIZE = 20;
const QUESTION_TYPE_OPTIONS = [
  { value: 0, label: "父子题" },
  { value: 1, label: "选择题" },
  { value: 2, label: "简答题" },
  { value: 3, label: "判断题" },
  { value: 4, label: "多选题" },
] as const;
const QUESTION_TYPE_META: Record<
  number,
  {
    label: string;
    answerTypeLabel: string;
    answerLabel: string;
    requiresOptions: boolean;
    badgeClassName: string;
    answerPlaceholder: string;
  }
> = {
  0: {
    label: "父子题",
    answerTypeLabel: "父题说明",
    answerLabel: "父题说明",
    requiresOptions: false,
    badgeClassName: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
    answerPlaceholder: "可选",
  },
  1: {
    label: "选择题",
    answerTypeLabel: "选项答案",
    answerLabel: "正确答案",
    requiresOptions: true,
    badgeClassName: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    answerPlaceholder: "请输入正确选项，如 A / AC / 选项内容",
  },
  2: {
    label: "简答题",
    answerTypeLabel: "简答答案",
    answerLabel: "参考答案",
    requiresOptions: false,
    badgeClassName: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    answerPlaceholder: "请输入简答题参考答案",
  },
  3: {
    label: "判断题",
    answerTypeLabel: "判断答案",
    answerLabel: "正确答案",
    requiresOptions: false,
    badgeClassName: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    answerPlaceholder: "请输入判断题答案，如 对 / 错",
  },
  4: {
    label: "多选题",
    answerTypeLabel: "选项答案",
    answerLabel: "正确答案",
    requiresOptions: true,
    badgeClassName: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    answerPlaceholder: "请输入正确选项，如 AC",
  },
};

function getStatusFilterValue(value: string) {
  if (value === "active") return true;
  if (value === "inactive") return false;
  return undefined;
}

function getQuestionTypeMeta(type: number) {
  return (
    QUESTION_TYPE_META[type] ?? {
      label: `类型 ${type}`,
      answerTypeLabel: "通用答案",
      answerLabel: "答案",
      requiresOptions: false,
      badgeClassName: "border-border bg-muted/30 text-muted-foreground",
      answerPlaceholder: "请输入答案",
    }
  );
}

function isNullQuestionParent(parentId: number | null | undefined) {
  return parentId == null || parentId <= 0;
}

function getQuestionTypeSelectOptions(currentType?: string) {
  if (!currentType || QUESTION_TYPE_OPTIONS.some((item) => String(item.value) === currentType)) {
    return QUESTION_TYPE_OPTIONS;
  }

  return [
    ...QUESTION_TYPE_OPTIONS,
    {
      value: Number(currentType),
      label: `类型 ${currentType}`,
    },
  ].sort((left, right) => left.value - right.value);
}

export default function QuestionsPage() {
  const queryClient = useQueryClient();
  const [projectPage, setProjectPage] = useState(1);
  const [projectKeyword, setProjectKeyword] = useState("");
  const [projectKeywordDraft, setProjectKeywordDraft] = useState("");
  const [projectStatus, setProjectStatus] = useState("all");
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);

  const [questionPage, setQuestionPage] = useState(1);
  const [questionKeyword, setQuestionKeyword] = useState("");
  const [questionKeywordDraft, setQuestionKeywordDraft] = useState("");
  const [questionType, setQuestionType] = useState("all");
  const [questionTypeDraft, setQuestionTypeDraft] = useState("all");
  const [createQuestionOpen, setCreateQuestionOpen] = useState(false);

  const projectsQuery = useQuery({
    queryKey: ["admin-question-projects", projectPage, projectKeyword, projectStatus],
    queryFn: () =>
      listAdminQuestionProjects({
        page: projectPage,
        page_size: PROJECT_PAGE_SIZE,
        keyword: projectKeyword || undefined,
        is_active: getStatusFilterValue(projectStatus),
      }),
  });

  const questionsQuery = useQuery({
    queryKey: ["admin-questions", questionPage, questionKeyword, activeProjectId, questionType],
    queryFn: () =>
      listQuestions({
        page: questionPage,
        page_size: QUESTION_PAGE_SIZE,
        keyword: questionKeyword || undefined,
        project_id: activeProjectId ?? undefined,
        type: questionType === "all" ? undefined : Number(questionType),
        include_content: true,
      }),
    enabled: activeProjectId !== null,
  });

  const projectMap = useMemo(() => {
    return new Map<number, QuestionProject>((projectsQuery.data?.data ?? []).map((item) => [item.id, item]));
  }, [projectsQuery.data]);

  const createProjectMut = useMutation({
    mutationFn: (payload: QuestionProjectPayload) => createQuestionProject(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-question-projects"] });
      setCreateProjectOpen(false);
      toast.success("题库项目已创建");
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteProjectMut = useMutation({
    mutationFn: (id: number) => deleteQuestionProject(id),
    onSuccess: (_, id) => {
      if (activeProjectId === id) {
        setActiveProjectId(null);
        setQuestionPage(1);
      }
      queryClient.invalidateQueries({ queryKey: ["admin-question-projects"] });
      queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
      toast.success("题库项目已删除");
    },
    onError: (error) => toast.error(error.message),
  });

  const createQuestionMut = useMutation({
    mutationFn: (payload: QuestionPayload) => createQuestion(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
      queryClient.invalidateQueries({ queryKey: ["admin-question-projects"] });
      setCreateQuestionOpen(false);
      toast.success("题目已创建");
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteQuestionMut = useMutation({
    mutationFn: (id: number) => deleteQuestion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
      queryClient.invalidateQueries({ queryKey: ["admin-question-projects"] });
      toast.success("题目已删除");
    },
    onError: (error) => toast.error(error.message),
  });

  const projectTotalPages = Math.max(1, Math.ceil((projectsQuery.data?.total ?? 0) / PROJECT_PAGE_SIZE));
  const questionTotalPages = Math.max(1, Math.ceil((questionsQuery.data?.total ?? 0) / QUESTION_PAGE_SIZE));

  return (
    <div className="grid h-full min-h-0 min-w-0 gap-4 overflow-hidden grid-rows-[minmax(18rem,0.85fr)_minmax(0,1fr)] lg:grid-cols-[380px_minmax(0,1fr)] lg:grid-rows-1">
      <section className="flex min-h-0 min-w-0 flex-col gap-3 overflow-hidden">
        <div className="flex items-center gap-2">
          <form
            className="m-0.5 flex flex-1 items-center gap-3 py-1"
            onSubmit={(event) => {
              event.preventDefault();
              setProjectPage(1);
              setActiveProjectId(null);
              setQuestionPage(1);
              setProjectKeyword(projectKeywordDraft.trim());
            }}
          >
            <div className="relative flex-1">
              <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={projectKeywordDraft}
                onChange={(event) => setProjectKeywordDraft(event.target.value)}
                placeholder="搜索项目"
                className="h-8 pl-7 text-sm"
              />
            </div>
            <Button type="submit" size="sm" variant="outline" className="h-8 text-sm">
              查询
            </Button>
          </form>
          <Dialog open={createProjectOpen} onOpenChange={setCreateProjectOpen}>
            <DialogTrigger asChild>
              <Button type="button" size="sm" className="h-8 gap-1 text-sm">
                <Plus className="h-3.5 w-3.5" />
                新建
              </Button>
            </DialogTrigger>
            <QuestionProjectEditor
              title="新建题库项目"
              confirmText="创建"
              loading={createProjectMut.isPending}
              onSubmit={(payload) => createProjectMut.mutate(payload)}
            />
          </Dialog>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-8 items-center overflow-hidden rounded-lg border text-sm">
            {[
              { value: "all", label: "全部" },
              { value: "active", label: "启用" },
              { value: "inactive", label: "停用" },
            ].map((item) => (
              <button
                key={item.value}
                onClick={() => {
                  setProjectPage(1);
                  setActiveProjectId(null);
                  setQuestionPage(1);
                  setProjectStatus(item.value);
                }}
                className={`h-full px-3 transition-colors ${
                  projectStatus === item.value ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="admin-list-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border divide-y [--admin-list-min-width:20rem]">
          {projectsQuery.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">加载中...</p>
          ) : (
            <>
              {projectsQuery.data?.data.map((project) => (
                <QuestionProjectRow
                  key={project.id}
                  item={project}
                  selected={activeProjectId === project.id}
                  onSelect={() => {
                    setActiveProjectId(project.id);
                    setQuestionPage(1);
                  }}
                  onDelete={() => deleteProjectMut.mutate(project.id)}
                />
              ))}
              {(!projectsQuery.data?.data || projectsQuery.data.data.length === 0) && (
                <p className="py-8 text-center text-sm text-muted-foreground">暂无题库项目</p>
              )}
            </>
          )}
        </div>

        {(projectsQuery.data?.total ?? 0) > PROJECT_PAGE_SIZE && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              第 {projectPage}/{projectTotalPages} 页
            </span>
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2 text-sm"
                disabled={projectPage <= 1}
                onClick={() => {
                  setProjectPage(projectPage - 1);
                  setActiveProjectId(null);
                  setQuestionPage(1);
                }}
              >
                上一页
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2 text-sm"
                disabled={projectPage >= projectTotalPages}
                onClick={() => {
                  setProjectPage(projectPage + 1);
                  setActiveProjectId(null);
                  setQuestionPage(1);
                }}
              >
                下一页
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className="flex min-h-0 min-w-0 flex-col gap-4 overflow-hidden lg:border-l lg:border-border/60 lg:pl-4">
        <div className="space-y-2">
          <form
            className="m-0.5 flex items-center gap-3 flex-wrap py-1"
            onSubmit={(event) => {
              event.preventDefault();
              setQuestionPage(1);
              setQuestionKeyword(questionKeywordDraft.trim());
              setQuestionType(questionTypeDraft.trim());
            }}
          >
            <div className="relative">
              <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={questionKeywordDraft}
                onChange={(event) => setQuestionKeywordDraft(event.target.value)}
                placeholder="搜索题目"
                className="h-8 w-52 pl-7 text-sm"
              />
            </div>
            <Select value={questionTypeDraft} onValueChange={setQuestionTypeDraft}>
              <SelectTrigger size="sm" className="w-32">
                <SelectValue placeholder="全部题型" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部题型</SelectItem>
                {QUESTION_TYPE_OPTIONS.map((item) => (
                  <SelectItem key={item.value} value={String(item.value)}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="submit" size="sm" variant="outline" className="h-8 text-sm">
              查询
            </Button>
            <div className="flex justify-end">
              <Dialog open={createQuestionOpen} onOpenChange={setCreateQuestionOpen}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 gap-1 text-sm"
                    disabled={activeProjectId === null}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    新建题目
                  </Button>
                </DialogTrigger>
                {createQuestionOpen && (
                  <QuestionEditor
                    title="新建题目"
                    confirmText="创建"
                    loading={createQuestionMut.isPending}
                    projects={projectsQuery.data?.data ?? []}
                    defaultProjectId={activeProjectId}
                    onSubmit={(payload) => createQuestionMut.mutate(payload)}
                  />
                )}
              </Dialog>
            </div>
          </form>
        </div>

        <div className="admin-list-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border divide-y [--admin-list-min-width:30rem]">
          {activeProjectId === null ? (
            <p className="py-8 text-center text-sm text-muted-foreground">请先选择左侧项目</p>
          ) : questionsQuery.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">加载中...</p>
          ) : (
            <>
              {questionsQuery.data?.data.map((question) => (
                <QuestionRow
                  key={question.id}
                  item={question}
                  projects={projectsQuery.data?.data ?? []}
                  projectName={projectMap.get(question.project_id)?.name ?? `项目 ${question.project_id}`}
                  onDelete={() => deleteQuestionMut.mutate(question.id)}
                />
              ))}
              {(!questionsQuery.data?.data || questionsQuery.data.data.length === 0) && (
                <p className="py-8 text-center text-sm text-muted-foreground">暂无题目数据</p>
              )}
            </>
          )}
        </div>

        {(questionsQuery.data?.total ?? 0) > QUESTION_PAGE_SIZE && (
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              共 {questionsQuery.data?.total ?? 0} 条 · 第 {questionPage}/{questionTotalPages} 页
            </p>
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2 text-sm"
                disabled={questionPage <= 1}
                onClick={() => setQuestionPage(1)}
              >
                首页
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2 text-sm"
                disabled={questionPage <= 1}
                onClick={() => setQuestionPage(questionPage - 1)}
              >
                上一页
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2 text-sm"
                disabled={questionPage >= questionTotalPages}
                onClick={() => setQuestionPage(questionPage + 1)}
              >
                下一页
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2 text-sm"
                disabled={questionPage >= questionTotalPages}
                onClick={() => setQuestionPage(questionTotalPages)}
              >
                末页
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function QuestionProjectRow({
  item,
  selected,
  onSelect,
  onDelete,
}: {
  item: QuestionProject;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const toggleProjectPayload: QuestionProjectPayload = {
    name: item.name,
    description: item.description,
    version: item.version ?? 1,
    sort: item.sort,
    is_active: !item.is_active,
  };

  const updateMut = useMutation({
    mutationFn: (payload: QuestionProjectPayload) => updateQuestionProject(item.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-question-projects"] });
      setEditOpen(false);
      toast.success("题库项目已更新");
    },
    onError: (error) => toast.error(error.message),
  });

  const toggleMut = useMutation({
    mutationFn: () => updateQuestionProject(item.id, toggleProjectPayload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-question-projects"] });
      queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
      toast.success(item.is_active ? "题库项目已停用" : "题库项目已启用");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div
      onClick={onSelect}
      className={`group w-full cursor-pointer text-left transition-colors ${
        selected ? "bg-primary/8" : "hover:bg-muted/40"
      }`}
    >
      <div className="flex items-start gap-2 px-3 py-1.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold">{item.name}</span>
            <Badge variant={item.is_active ? "default" : "secondary"} className="text-[10px]">
              {item.is_active ? "启用" : "停用"}
            </Badge>
          </div>
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{item.description || "无描述"}</p>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <span>版本 {item.version ?? "-"}</span>
            <span>排序 {item.sort}</span>
            {typeof item.question_count === "number" && <span>{item.question_count} 题</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5" onClick={(event) => event.stopPropagation()}>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6"
            onClick={() => toggleMut.mutate()}
            disabled={toggleMut.isPending}
            title={item.is_active ? "停用" : "启用"}
          >
            {item.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </Button>
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogTrigger asChild>
              <Button size="icon" variant="ghost" className="h-6 w-6">
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </DialogTrigger>
            <QuestionProjectEditor
              title={`编辑项目 #${item.id}`}
              confirmText="保存"
              loading={updateMut.isPending}
              initialValue={item}
              onSubmit={(payload) => updateMut.mutate(payload)}
            />
          </Dialog>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>确认删除题库项目</AlertDialogTitle>
                <AlertDialogDescription>
                  删除后该项目下题目需由后端自行保证一致性，请确认。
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
      </div>
    </div>
  );
}

function QuestionRow({
  item,
  projects,
  projectName,
  onDelete,
}: {
  item: QuestionItem;
  projects: QuestionProject[];
  projectName: string;
  onDelete: () => void;
}) {
  const queryClient = useQueryClient();
  const [editItem, setEditItem] = useState<QuestionItem | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const optionEntries = useMemo(() => getQuestionOptionEntries(item), [item]);
  const media = useMemo(() => summarizeQuestionContent(item.content), [item.content]);
  const typeMeta = getQuestionTypeMeta(item.type);
  const parentId = isNullQuestionParent(item.parent_id) ? null : item.parent_id;
  const isFamilyQuestion = item.type !== 0 && (parentId !== null || (item.sub_questions?.length ?? 0) > 0);
  const showAnswerRow = item.type !== 0 || Boolean(item.answer);

  const updateMut = useMutation({
    mutationFn: (changes: Partial<QuestionPayload>) => updateQuestion(item.id, changes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
      queryClient.invalidateQueries({ queryKey: ["admin-question-projects"] });
      queryClient.invalidateQueries({ queryKey: ["admin-question-preview"] });
      setEditItem(null);
      toast.success("题目已更新");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div
      onClick={() => setPreviewOpen(true)}
      className="group flex w-full min-w-0 cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors hover:bg-muted/40"
    >
      <span className="w-14 shrink-0 pt-0.5 text-xs font-mono text-muted-foreground">#{item.id}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start gap-2">
          <QuestionContent
            compact
            text={item.title}
            blocks={item.content?.title}
            formulas={item.content?.formulas}
            className="min-w-0 flex-1 text-sm font-medium leading-snug"
          />
          <div className="flex shrink-0 items-center gap-1 pt-0.5">
            {media.hasFigure ? <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" aria-label="含插图" /> : null}
            {media.hasTable ? <Table2 className="h-3.5 w-3.5 text-muted-foreground" aria-label="含表格" /> : null}
            {media.hasCode ? <Code2 className="h-3.5 w-3.5 text-muted-foreground" aria-label="含代码" /> : null}
            <Badge variant="outline" className={`shrink-0 text-[10px] ${typeMeta.badgeClassName}`}>
              {typeMeta.label}
            </Badge>
            {isFamilyQuestion ? (
              <Badge variant="outline" className="shrink-0 text-[10px] text-muted-foreground">
                子题
              </Badge>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="truncate">{projectName}</span>
          <span>排序 {item.sort}</span>
          {parentId !== null ? <span>父题 #{parentId}</span> : null}
        </div>
        {typeMeta.requiresOptions && optionEntries.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {optionEntries.slice(0, 4).map((opt) => (
              <div
                key={opt.index}
                className={`max-w-56 truncate rounded border px-1.5 py-0.5 text-xs ${
                  opt.isCorrect
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-border/70 bg-muted/30 text-muted-foreground"
                }`}
              >
                <QuestionContent
                  compact
                  text={opt.text}
                  blocks={opt.blocks}
                  formulas={item.content?.formulas}
                  className="inline"
                />
              </div>
            ))}
            {optionEntries.length > 4 ? (
              <span className="self-center text-xs text-muted-foreground">+{optionEntries.length - 4}</span>
            ) : null}
          </div>
        )}
        {showAnswerRow && (
          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <span className="shrink-0 pt-0.5">{typeMeta.answerLabel}</span>
            {item.type === 2 ? (
              <QuestionContent
                compact
                text={item.answer || "-"}
                blocks={item.content?.answer}
                formulas={item.content?.formulas}
                className="min-w-0 flex-1 text-xs"
              />
            ) : (
              <span className="truncate font-medium text-foreground/80">{item.answer || "-"}</span>
            )}
          </div>
        )}
      </div>
      <div className="flex w-16 shrink-0 flex-col items-end gap-1">
        <Badge variant={item.is_active ? "default" : "secondary"} className="px-2 text-[10px]">
          {item.is_active ? "启用" : "停用"}
        </Badge>
      </div>
      <div
        className="flex w-20 shrink-0 items-center justify-end gap-0.5 pt-0.5"
        onClick={(event) => event.stopPropagation()}
      >
        <Button
          size="icon"
          variant="ghost"
          className="h-6 w-6"
          title="预览题目"
          onClick={() => setPreviewOpen(true)}
        >
          <Eye className="h-3.5 w-3.5" />
        </Button>
        <Dialog open={editItem !== null} onOpenChange={(open) => setEditItem(open ? item : null)}>
          <DialogTrigger asChild>
            <Button size="icon" variant="ghost" className="h-6 w-6" title="编辑题目">
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </DialogTrigger>
          {editItem && (
            <QuestionEditor
              title={`编辑题目 #${item.id}`}
              confirmText="保存"
              loading={updateMut.isPending}
              projects={projects}
              initialValue={editItem}
              onSubmit={(payload) => {
                const changes = getQuestionChanges(editItem, payload);
                if (Object.keys(changes).length) updateMut.mutate(changes);
                else setEditItem(null);
              }}
            />
          )}
        </Dialog>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive hover:text-destructive" title="删除题目">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认删除题目</AlertDialogTitle>
              <AlertDialogDescription>删除后不可恢复，请确认该题目不再需要。</AlertDialogDescription>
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
      <QuestionPreviewDialog
        item={item}
        projects={projects}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
      />
    </div>
  );
}

function QuestionPreviewDialog({
  item,
  projects,
  open,
  onOpenChange,
}: {
  item: QuestionItem;
  projects: QuestionProject[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const rootId = item.parent_id ?? item.id;
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const effectiveFocusedId = focusedId ?? item.id;
  const detailQuery = useQuery({
    queryKey: ["admin-question-preview", rootId],
    queryFn: () => getQuestion(rootId),
    enabled: open,
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setFocusedId(null);
    onOpenChange(nextOpen);
  };

  useEffect(() => {
    if (!open || !detailQuery.data || item.parent_id == null) return;
    const target = document.getElementById(`preview-q-${item.id}`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [open, detailQuery.data, item.id, item.parent_id]);

  const handleBlankClick = (blank: BlankLabelInfo) => {
    setFocusedId(blank.subId);
    document.getElementById(`preview-q-${blank.subId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const hasSubQuestions = (detailQuery.data?.sub_questions?.length ?? 0) > 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-h-[88vh] overflow-y-auto sm:max-w-4xl"
        onClick={(event) => event.stopPropagation()}
      >
        <DialogHeader>
          <DialogTitle>{hasSubQuestions ? "复合题预览" : "题目预览"}</DialogTitle>
        </DialogHeader>
        {detailQuery.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">加载题目中...</p>
        ) : detailQuery.error ? (
          <p className="py-10 text-center text-sm text-destructive">{detailQuery.error.message}</p>
        ) : detailQuery.data ? (
          <QuestionPreviewCard
            item={detailQuery.data}
            projects={projects}
            activeId={effectiveFocusedId}
            onBlankClick={handleBlankClick}
          />
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">未获取到题目数据</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SharedOptionPoolPanel({ pool }: { pool: SharedOptionPool }) {
  const [expanded, setExpanded] = useState(pool.isWordBank);

  return (
    <div className="overflow-hidden rounded-lg border bg-muted/20">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium hover:bg-muted/40"
      >
        <span>
          {pool.isWordBank ? "词库" : "共用选项"}（{pool.items.length}）
        </span>
        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {expanded && (
        <div className="border-t p-3">
          {pool.isWordBank ? (
            <div className="flex flex-wrap gap-2">
              {pool.items.map((opt) => (
                <div
                  key={opt.key}
                  className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 text-sm"
                >
                  <span className="font-semibold text-primary">{opt.key}</span>
                  <QuestionContent text={opt.text} blocks={opt.blocks} formulas={opt.formulas} />
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y rounded-md border bg-card">
              {pool.items.map((opt) => (
                <div key={opt.key} className="flex items-start gap-2.5 px-3 py-2 text-sm">
                  <span className="mt-0.5 font-semibold text-primary">{opt.key}</span>
                  <QuestionContent
                    text={opt.text}
                    blocks={opt.blocks}
                    formulas={opt.formulas}
                    className="min-w-0 flex-1"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function QuestionPreviewCard({
  item,
  projects,
  activeId,
  onBlankClick,
  sharedPool,
  level = 0,
  subIndex,
}: {
  item: QuestionItem;
  projects: QuestionProject[];
  activeId: number;
  onBlankClick?: (blank: BlankLabelInfo) => void;
  sharedPool?: SharedOptionPool | null;
  level?: number;
  subIndex?: number;
}) {
  const typeMeta = getQuestionTypeMeta(item.type);
  const projectName = projects.find((project) => project.id === item.project_id)?.name ?? `项目 ${item.project_id}`;
  const children = useMemo(
    () =>
      [...(item.sub_questions ?? [])].sort((left, right) => {
        if (left.sort !== right.sort) return left.sort - right.sort;
        return left.id - right.id;
      }),
    [item.sub_questions],
  );
  const childSharedPool = useMemo(() => detectSharedOptionPool(children), [children]);
  const blanks = useMemo(() => buildBlankLabels(children), [children]);
  const optionEntries = useMemo(() => getQuestionOptionEntries(item), [item]);
  const showOptions = (typeMeta.requiresOptions || item.type === 3) && optionEntries.length > 0 && !sharedPool;
  const correctOptions = optionEntries.filter((opt) => opt.isCorrect);
  const showAnswer = item.type === 2 || (Boolean(item.answer) && (!showOptions || !correctOptions.length));
  const isHighlighted = level > 0 && activeId === item.id;

  return (
    <div
      id={`preview-q-${item.id}`}
      className={`rounded-lg border transition-colors ${
        isHighlighted ? "border-primary/50 bg-primary/5" : "bg-card"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 border-b px-3.5 py-2 text-xs">
        {level > 0 && typeof subIndex === "number" ? (
          <Badge variant={isHighlighted ? "default" : "outline"} className="text-[10px]">
            小题 {subIndex + 1}
          </Badge>
        ) : children.length > 0 ? (
          <Badge variant="outline" className="text-[10px]">
            共 {children.length} 小题
          </Badge>
        ) : null}
        <Badge variant="outline" className={`text-[10px] ${typeMeta.badgeClassName}`}>
          {typeMeta.label}
        </Badge>
        <span className="text-muted-foreground">{projectName}</span>
        <span className="font-mono text-muted-foreground">#{item.id}</span>
        <span className="text-muted-foreground">排序 {item.sort}</span>
      </div>

      <div className="space-y-3.5 p-4">
        <QuestionContent
          text={item.title}
          blocks={item.content?.title}
          formulas={item.content?.formulas}
          blanks={blanks}
          onBlankClick={onBlankClick}
          className="text-sm leading-relaxed"
        />

        {childSharedPool && <SharedOptionPoolPanel pool={childSharedPool} />}

        {showOptions && (
          <div className="grid gap-2">
            {optionEntries.map((opt) => (
              <div
                key={`${item.id}-${opt.index}`}
                className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm ${
                  opt.isCorrect
                    ? "border-emerald-500/45 bg-emerald-500/10"
                    : "border-border bg-muted/15"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <QuestionContent
                    text={opt.text}
                    blocks={opt.blocks}
                    formulas={item.content?.formulas}
                  />
                </div>
                {opt.isCorrect ? (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : null}
              </div>
            ))}
          </div>
        )}

        {showAnswer && (
          <div className="rounded-lg border bg-muted/35 px-3.5 py-2.5">
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">{typeMeta.answerLabel}</p>
            {item.type === 2 ? (
              <QuestionContent
                text={item.answer || "暂无答案"}
                blocks={item.content?.answer}
                formulas={item.content?.formulas}
                className="text-sm"
              />
            ) : sharedPool && correctOptions.length ? (
              correctOptions.map(({ key, index }) => {
                const opt = sharedPool.items[index];
                return (
                  <div key={key} className="flex items-start gap-2 text-sm">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">{key}</span>
                    <QuestionContent text={opt.text} blocks={opt.blocks} formulas={opt.formulas} className="min-w-0 flex-1" />
                  </div>
                );
              })
            ) : (
              <div className="whitespace-pre-wrap text-sm">{item.answer}</div>
            )}
          </div>
        )}
      </div>

      {children.length > 0 && (
        <div className="space-y-3 border-t bg-muted/10 p-3.5">
          {children.map((child, idx) => (
            <QuestionPreviewCard
              key={child.id}
              item={child}
              projects={projects}
              activeId={activeId}
              sharedPool={childSharedPool}
              level={level + 1}
              subIndex={idx}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function QuestionProjectEditor({
  title,
  confirmText,
  loading,
  initialValue,
  onSubmit,
}: {
  title: string;
  confirmText: string;
  loading: boolean;
  initialValue?: QuestionProject;
  onSubmit: (payload: QuestionProjectPayload) => void;
}) {
  const [name, setName] = useState(initialValue?.name ?? "");
  const [description, setDescription] = useState(initialValue?.description ?? "");
  const [version, setVersion] = useState(String(initialValue?.version ?? 1));
  const [sort, setSort] = useState(String(initialValue?.sort ?? 0));
  const [isActive, setIsActive] = useState(initialValue?.is_active ?? true);

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div className="space-y-1">
          <Label>项目名称</Label>
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>描述</Label>
          <Textarea value={description} onChange={(event) => setDescription(event.target.value)} className="min-h-24" />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label>版本</Label>
            <Input value={version} onChange={(event) => setVersion(event.target.value)} type="number" />
          </div>
          <div className="space-y-1">
            <Label>排序</Label>
            <Input value={sort} onChange={(event) => setSort(event.target.value)} type="number" />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-lg border px-3 py-2">
          <div>
            <p className="text-sm font-medium">启用状态</p>
            <p className="text-xs text-muted-foreground">停用后仍可在后台维护，但不会对外启用。</p>
          </div>
          <Switch checked={isActive} onCheckedChange={setIsActive} />
        </div>
      </div>
      <DialogFooter>
        <Button
          onClick={() =>
            onSubmit({
              name: name.trim(),
              description: description.trim(),
              version: Number(version),
              sort: Number(sort),
              is_active: isActive,
            })
          }
          disabled={loading || !name.trim() || description.trim() === "" || version.trim() === "" || sort.trim() === ""}
        >
          {confirmText}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

function QuestionEditor({
  title,
  confirmText,
  loading,
  projects,
  initialValue,
  defaultProjectId,
  onSubmit,
}: {
  title: string;
  confirmText: string;
  loading: boolean;
  projects: QuestionProject[];
  initialValue?: QuestionItem;
  defaultProjectId?: number | null;
  onSubmit: (payload: QuestionPayload) => void;
}) {
  const isEditMode = Boolean(initialValue);
  const [projectId, setProjectId] = useState(String(initialValue?.project_id ?? defaultProjectId ?? ""));
  const [parentMode, setParentMode] = useState<"null" | "id">(isNullQuestionParent(initialValue?.parent_id) ? "null" : "id");
  const [parentId, setParentId] = useState(isNullQuestionParent(initialValue?.parent_id) ? "" : String(initialValue?.parent_id));
  const [type, setType] = useState(String(initialValue?.type ?? 1));
  const [titleValue, setTitleValue] = useState(initialValue?.title ?? "");
  const [options, setOptions] = useState(() => initialValue?.options.length ? initialValue.options : ["", ""]);
  const [answer, setAnswer] = useState(initialValue?.answer ?? "");
  const [sort, setSort] = useState(String(initialValue?.sort ?? 0));
  const [isActive, setIsActive] = useState(initialValue?.is_active ?? true);
  const typeMeta = getQuestionTypeMeta(Number(type));
  const typeOptions = getQuestionTypeSelectOptions(type);

  const isParent = type === "0";
  const parentIdValue = isParent || parentMode === "null" ? null : Number(parentId);

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div className={`grid gap-3 ${isEditMode ? "md:grid-cols-1" : "md:grid-cols-3"}`}>
          {isEditMode ? null : (
            <div className="space-y-1 md:col-span-2">
              <Label>所属项目</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="选择题库项目" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={String(project.id)}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1">
            <Label>题目类型</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue placeholder="选择题型" />
              </SelectTrigger>
              <SelectContent>
                {typeOptions.map((item) => (
                  <SelectItem key={item.value} value={String(item.value)}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label>父题</Label>
            <Select disabled={isParent} value={isParent ? "null" : parentMode} onValueChange={(value) => setParentMode(value as "null" | "id")}>
              <SelectTrigger>
                <SelectValue placeholder="父题类型" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="null">NULL</SelectItem>
                <SelectItem value="id">指定父题 ID</SelectItem>
              </SelectContent>
            </Select>
            {!isParent && parentMode === "id" && (
              <Input
                value={parentId}
                onChange={(event) => setParentId(event.target.value)}
                type="number"
                placeholder="请输入父题 ID"
              />
            )}
          </div>
          <div className="space-y-1">
            <Label>排序</Label>
            <Input value={sort} onChange={(event) => setSort(event.target.value)} type="number" />
          </div>
        </div>
        <div className="space-y-1">
          <Label>题目标题</Label>
          <Textarea value={titleValue} onChange={(event) => setTitleValue(event.target.value)} className="min-h-24" />
        </div>
        {typeMeta.requiresOptions && (
          <div className="space-y-2">
            {options.map((option, index) => {
              const label = "选项 " + String.fromCharCode(65 + index);
              return (
                <div key={index} className="flex items-start gap-2">
                  <Label className="shrink-0 pt-3" htmlFor={"question-option-" + index}>{label}</Label>
                  <Textarea
                    id={"question-option-" + index}
                    value={option}
                    onChange={(event) => {
                      const updated = [...options];
                      updated[index] = event.target.value;
                      setOptions(updated);
                    }}
                    className="min-h-16 resize-y"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={"删除" + label}
                    disabled={options.length === 1}
                    onClick={() => setOptions(options.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
            <Button type="button" size="sm" variant="outline" disabled={options.length >= 26} onClick={() => setOptions([...options, ""])}>
              <Plus className="h-4 w-4" /> 添加选项
            </Button>
          </div>
        )}
        <div className="space-y-1">
          <Label>{typeMeta.answerLabel}</Label>
          {Number(type) === 2 || isParent ? (
            <Textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              className="min-h-24"
              placeholder={typeMeta.answerPlaceholder}
            />
          ) : (
            <Input
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder={typeMeta.answerPlaceholder}
            />
          )}
        </div>
        <div className="flex items-center justify-between rounded-lg border px-3 py-2">
          <p className="text-sm font-medium">启用状态</p>
          <Switch checked={isActive} onCheckedChange={setIsActive} />
        </div>
      </div>
      <DialogFooter>
        <Button
          onClick={() =>
            onSubmit({
              project_id: Number(projectId),
              parent_id: parentIdValue,
              type: Number(type),
              title: titleValue,
              options: typeMeta.requiresOptions ? options : [],
              answer,
              sort: Number(sort),
              is_active: isActive,
            })
          }
          disabled={
            loading ||
            !projectId ||
            !titleValue.trim() ||
            (!isParent && !answer.trim()) ||
            type.trim() === "" ||
            sort.trim() === "" ||
            (parentIdValue !== null && (!Number.isInteger(parentIdValue) || parentIdValue < 1)) ||
            (typeMeta.requiresOptions && options.some((option) => !option.trim()))
          }
        >
          {confirmText}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
