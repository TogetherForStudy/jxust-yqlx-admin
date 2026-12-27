import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { marked } from "marked";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { signImage, uploadImage } from "@/api/images";
import { extractLocalImagePaths } from "@/lib/markdown-images";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Bold,
  CheckSquare,
  Code,
  FileCode,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Strikethrough,
  Table as TableIcon,
} from "lucide-react";

marked.setOptions({ gfm: true, breaks: true });

async function signMissingPaths(
  paths: string[],
  currentMap: Record<string, string>,
): Promise<Record<string, string>> {
  const missing = paths.filter((p) => !currentMap[p]);
  if (missing.length === 0) return {};
  const newSigns: Record<string, string> = {};
  await Promise.all(
    missing.map(async (uri) => {
      try {
        const res = await signImage(uri, 7200);
        if (res.signed_url) newSigns[uri] = res.signed_url;
      } catch {
        // 预览失败时保留原 URI
      }
    }),
  );
  return newSigns;
}

type Sel = { start: number; end: number };

function applyWrap(value: string, sel: Sel, before: string, after = before) {
  const selected = value.slice(sel.start, sel.end);
  const next = value.slice(0, sel.start) + before + selected + after + value.slice(sel.end);
  const start = sel.start + before.length;
  const end = start + selected.length;
  return { next, start, end };
}

function applyLinePrefix(value: string, sel: Sel, prefix: string) {
  const lineStart = value.lastIndexOf("\n", sel.start - 1) + 1;
  const rawEnd = value.indexOf("\n", sel.end);
  const lineEnd = rawEnd === -1 ? value.length : rawEnd;
  const block = value.slice(lineStart, lineEnd);
  const nextBlock = block
    .split("\n")
    .map((line) => (line.startsWith(prefix) ? line : `${prefix}${line}`))
    .join("\n");
  const next = value.slice(0, lineStart) + nextBlock + value.slice(lineEnd);
  return { next, start: lineStart, end: lineStart + nextBlock.length };
}

function applyHeading(value: string, sel: Sel, level: 1 | 2 | 3) {
  const hashes = "#".repeat(level) + " ";
  const lineStart = value.lastIndexOf("\n", sel.start - 1) + 1;
  const rawEnd = value.indexOf("\n", sel.start);
  const lineEnd = rawEnd === -1 ? value.length : rawEnd;
  const line = value.slice(lineStart, lineEnd).replace(/^#{1,6}\s+/, "");
  const nextLine = hashes + line;
  const next = value.slice(0, lineStart) + nextLine + value.slice(lineEnd);
  const cursor = lineStart + nextLine.length;
  return { next, start: cursor, end: cursor };
}

type MarkdownEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

export function MarkdownEditor({ value, onChange }: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingSel = useRef<Sel | null>(null);

  const currentSel = (): Sel => {
    const el = textareaRef.current;
    if (!el) return { start: value.length, end: value.length };
    return { start: el.selectionStart, end: el.selectionEnd };
  };

  const commit = (next: string, start: number, end: number) => {
    pendingSel.current = { start, end };
    onChange(next);
  };

  useLayoutEffect(() => {
    const el = textareaRef.current;
    const sel = pendingSel.current;
    if (!el || !sel) return;
    el.focus();
    el.setSelectionRange(sel.start, sel.end);
    pendingSel.current = null;
  });

  const wrap = (before: string, after = before) => {
    const { next, start, end } = applyWrap(value, currentSel(), before, after);
    commit(next, start, end);
  };

  const prefixLines = (prefix: string) => {
    const { next, start, end } = applyLinePrefix(value, currentSel(), prefix);
    commit(next, start, end);
  };

  const heading = (level: 1 | 2 | 3) => {
    const { next, start, end } = applyHeading(value, currentSel(), level);
    commit(next, start, end);
  };

  const insertSnippet = (snippet: string) => {
    const sel = currentSel();
    const next = value.slice(0, sel.start) + snippet + value.slice(sel.end);
    const cursor = sel.start + snippet.length;
    commit(next, cursor, cursor);
  };

  const insertLink = () => {
    const sel = currentSel();
    const selected = value.slice(sel.start, sel.end) || "链接文字";
    const url = window.prompt("输入链接地址", "https://");
    if (!url) return;
    const snippet = `[${selected}](${url})`;
    const next = value.slice(0, sel.start) + snippet + value.slice(sel.end);
    commit(next, sel.start + snippet.length, sel.start + snippet.length);
  };

  const insertFence = () => {
    const sel = currentSel();
    const selected = value.slice(sel.start, sel.end);
    const snippet = selected.includes("\n") || !selected
      ? `\`\`\`\n${selected}\n\`\`\`\n`
      : `\`${selected}\``;
    const next = value.slice(0, sel.start) + snippet + value.slice(sel.end);
    if (selected.includes("\n") || !selected) {
      const start = sel.start + 4;
      commit(next, start, start + selected.length);
    } else {
      commit(next, sel.start + 1, sel.start + 1 + selected.length);
    }
  };

  const handleUploadFiles = async (files: FileList | File[]) => {
    const images = Array.from(files).filter((file) => file.type.startsWith("image/"));
    if (images.length === 0) return;
    const el = textareaRef.current;
    let current = el?.value ?? value;
    let pos = el?.selectionStart ?? current.length;
    for (const file of images) {
      const toastId = toast.loading(`正在上传图片: ${file.name}`);
      try {
        const img = await uploadImage(file);
        const snippet = `![${img.original_name || file.name}](${img.path})\n`;
        current = current.slice(0, pos) + snippet + current.slice(pos);
        pos += snippet.length;
        commit(current, pos, pos);
        toast.success("图片上传成功", { id: toastId });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "图片上传失败", { id: toastId });
      }
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      event.preventDefault();
      void handleUploadFiles(files);
    }
  };

  const onDrop = (event: DragEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.dataTransfer.files).filter((file) => file.type.startsWith("image/"));
    if (files.length === 0) return;
    event.preventDefault();
    void handleUploadFiles(files);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Tab") {
      event.preventDefault();
      insertSnippet("  ");
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
      event.preventDefault();
      wrap("**");
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "i") {
      event.preventDefault();
      wrap("*");
    }
  };

  return (
    <div className="notification-md flex min-h-0 flex-1 flex-col">
      <div className="md-split-shell">
        <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/40 p-1.5">
          <ToolBtn title="一级标题" onClick={() => heading(1)}><Heading1 className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="二级标题" onClick={() => heading(2)}><Heading2 className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="三级标题" onClick={() => heading(3)}><Heading3 className="h-3.5 w-3.5" /></ToolBtn>
          <Sep />
          <ToolBtn title="加粗 (Ctrl+B)" onClick={() => wrap("**")}><Bold className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="斜体 (Ctrl+I)" onClick={() => wrap("*")}><Italic className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="删除线" onClick={() => wrap("~~")}><Strikethrough className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="行内代码" onClick={() => wrap("`")}><Code className="h-3.5 w-3.5" /></ToolBtn>
          <Sep />
          <ToolBtn title="无序列表" onClick={() => prefixLines("- ")}><List className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="有序列表" onClick={() => prefixLines("1. ")}><ListOrdered className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="任务清单" onClick={() => prefixLines("- [ ] ")}><CheckSquare className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="引用" onClick={() => prefixLines("> ")}><Quote className="h-3.5 w-3.5" /></ToolBtn>
          <Sep />
          <ToolBtn title="代码块" onClick={insertFence}><FileCode className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="表格" onClick={() => insertSnippet("| 列 A | 列 B |\n| --- | --- |\n|  |  |\n")}><TableIcon className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="链接" onClick={insertLink}><LinkIcon className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="上传图片" onClick={() => fileInputRef.current?.click()}><ImageIcon className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn title="分割线" onClick={() => insertSnippet("\n---\n")}><Minus className="h-3.5 w-3.5" /></ToolBtn>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void handleUploadFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>
        <div className="md-split">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onPaste={onPaste}
            onDrop={onDrop}
            onDragOver={(e) => e.preventDefault()}
            onKeyDown={onKeyDown}
            spellCheck={false}
            placeholder="输入 Markdown。右侧实时预览；支持粘贴或拖拽图片。"
            className="md-split-source"
          />
          <div className="md-split-preview">
            <MarkdownPreview value={value} emptyText="右侧预览" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolBtn({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={title} onClick={onClick}>
      {children}
    </Button>
  );
}

function Sep() {
  return <div className="mx-1 h-4 w-px bg-border" />;
}

const RE_CONTAINER = /^(:::+)\s*(\w+)\s*(.*?)\n([\s\S]*?)^\1\s*$/gm;
const RE_OBSIDIAN_CALLOUT = /^>\s*\[!(\w+)\]\s*([^\n]*)\n((?:>.*(?:\n|$))*)/gm;

function preprocessMarkdownForPreview(md: string): string {
  if (!md) return "";
  let out = md.replace(RE_CONTAINER, (_, _fence, type, title, content) => {
    const cleanTitle = (title || type).trim();
    const titleHtml = `<p class="callout-title"><strong>${cleanTitle}</strong></p>\n\n`;
    return `<div class="callout callout-${type.toLowerCase()}">\n\n${titleHtml}${content.trim()}\n\n</div>\n\n`;
  });
  out = out.replace(RE_OBSIDIAN_CALLOUT, (_, type, title, body) => {
    const cleanBody = body.split("\n").map((l: string) => l.replace(/^>\s?/, "")).join("\n");
    const cleanTitle = (title || type).trim();
    const titleHtml = `<p class="callout-title"><strong>${cleanTitle}</strong></p>\n\n`;
    return `<div class="callout callout-${type.toLowerCase()}">\n\n${titleHtml}${cleanBody.trim()}\n\n</div>\n\n`;
  });
  out = out.replace(/==([^=\n]+)==/g, "<mark>$1</mark>");
  return out;
}

export function MarkdownPreview({
  value,
  emptyText = "无正文",
}: {
  value: string;
  emptyText?: string;
}) {
  const [signedMap, setSignedMap] = useState<Record<string, string>>({});

  useEffect(() => {
    void signMissingPaths(extractLocalImagePaths(value), signedMap).then((newSigns) => {
      if (Object.keys(newSigns).length > 0) {
        setSignedMap((prev) => ({ ...prev, ...newSigns }));
      }
    });
  }, [value, signedMap]);

  const html = useMemo(() => {
    if (!value?.trim()) return "";
    let content = preprocessMarkdownForPreview(value);
    for (const [path, signedUrl] of Object.entries(signedMap)) {
      if (signedUrl) content = content.split(path).join(signedUrl);
    }
    const html = marked.parse(content, { async: false, gfm: true, breaks: true }) as string;
    const wrapped = html
      .replace(/<table>/gi, '<div class="table-wrapper"><table>')
      .replace(/<\/table>/gi, "</table></div>");
    return sanitizeHtml(wrapped);
  }, [value, signedMap]);

  if (!value.trim()) {
    return <p className="text-xs text-muted-foreground">{emptyText}</p>;
  }

  return (
    <div className="theme-border">
      <div
        className="markdown-preview-body md-prose max-w-none text-sm text-foreground"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
