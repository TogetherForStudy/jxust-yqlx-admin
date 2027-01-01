import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { signImage } from "@/api/images";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formulaStyle,
  getCompactBlocks,
  type BlankLabelInfo,
} from "@/lib/question-content";
import type {
  QuestionBlock,
  QuestionFormula,
  QuestionRun,
} from "@/types/api";

const SIGN_TTL_SECONDS = 1800;
const SIGN_SAFETY_MARGIN_MS = 60_000;

const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();
const inflightSigns = new Map<string, Promise<string>>();

async function resolveSignedImageUrl(
  src: string,
  forceRefresh = false,
): Promise<string> {
  if (!src.startsWith("/images/")) return src;
  const now = Date.now();
  if (!forceRefresh) {
    const cached = signedUrlCache.get(src);
    if (cached && cached.expiresAt - SIGN_SAFETY_MARGIN_MS > now) {
      return cached.url;
    }
    const pending = inflightSigns.get(src);
    if (pending) return pending;
  }

  const request = signImage(src, SIGN_TTL_SECONDS)
    .then((res) => {
      if (!res.signed_url) throw new Error("empty signed url");
      const expiresAt = res.expire_at
        ? res.expire_at * 1000
        : Date.now() + SIGN_TTL_SECONDS * 1000;
      signedUrlCache.set(src, { url: res.signed_url, expiresAt });
      return res.signed_url;
    })
    .finally(() => {
      inflightSigns.delete(src);
    });

  inflightSigns.set(src, request);
  return request;
}

export function QuestionRuns({
  runs,
  formulas,
  blanks,
  onBlankClick,
  className,
}: {
  runs?: QuestionRun[];
  formulas?: Record<string, QuestionFormula>;
  blanks?: Record<number, BlankLabelInfo>;
  onBlankClick?: (blank: BlankLabelInfo) => void;
  className?: string;
}) {
  if (!runs?.length) return null;

  return (
    <span className={className ? `q-runs ${className}` : "q-runs"}>
      {runs.map((run, index) => {
        if (run.math && formulas?.[run.math]) {
          const formula = formulas[run.math];
          return (
            <span
              key={index}
              role="img"
              aria-label={formula.tex}
              title={formula.tex}
              className="q-formula"
              style={formulaStyle(formula)}
            />
          );
        }

        if (run.blank) {
          const info = blanks?.[run.blank];
          if (info && onBlankClick) {
            return (
              <button
                key={index}
                type="button"
                className="q-blank q-blank-interactive"
                onClick={(event) => {
                  event.stopPropagation();
                  onBlankClick(info);
                }}
              >
                {info.label}
              </button>
            );
          }
          return (
            <span key={index} className="q-blank">
              {info ? info.label : run.blank}
            </span>
          );
        }

        if (!run.text) return null;
        if (run.style) {
          return (
            <span key={index} className={run.style}>
              {run.text}
            </span>
          );
        }
        return <span key={index}>{run.text}</span>;
      })}
    </span>
  );
}

function QuestionFigure({ block }: { block: QuestionBlock }) {
  const src = block.src ?? "";
  const ratio =
    block.width && block.height ? `${block.width} / ${block.height}` : undefined;
  const [reloadToken, setReloadToken] = useState(0);
  const [resolved, setResolved] = useState<{
    key: string;
    url: string;
    failed: boolean;
  }>({ key: "", url: "", failed: false });
  const [previewOpen, setPreviewOpen] = useState(false);

  const requestKey = `${src}#${reloadToken}`;
  const isCurrent = resolved.key === requestKey;
  const url = isCurrent ? resolved.url : "";
  const failed = !src || (isCurrent && resolved.failed);

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    resolveSignedImageUrl(src, reloadToken > 0)
      .then((signedUrl) => {
        if (!cancelled) setResolved({ key: requestKey, url: signedUrl, failed: false });
      })
      .catch(() => {
        if (!cancelled) setResolved({ key: requestKey, url: "", failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [src, reloadToken, requestKey]);

  const handleImageError = () => {
    if (block.preview && url !== block.preview) {
      setResolved({ key: requestKey, url: block.preview, failed: false });
    } else {
      setResolved({ key: requestKey, url: "", failed: true });
    }
  };

  const fullImageUrl = block.preview || url;

  return (
    <>
      <div className="q-figure w-full max-w-xl">
        {url && !failed ? (
          <button
            type="button"
            className="block w-full cursor-zoom-in text-left"
            onClick={(event) => {
              event.stopPropagation();
              setPreviewOpen(true);
            }}
          >
            <img
              src={url}
              alt={block.alt || "题目插图"}
              className="block max-h-80 w-full object-contain"
              style={ratio ? { aspectRatio: ratio } : undefined}
              onError={handleImageError}
            />
          </button>
        ) : (
          <button
            type="button"
            disabled={!failed}
            onClick={(event) => {
              event.stopPropagation();
              if (failed) setReloadToken((n) => n + 1);
            }}
            className="flex min-h-24 w-full items-center justify-center gap-1.5 text-xs text-neutral-500"
            style={ratio ? { aspectRatio: ratio } : undefined}
          >
            {failed ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>插图加载失败，点击重试</span>
              </>
            ) : (
              <span>正在加载插图…</span>
            )}
          </button>
        )}
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90vh] overflow-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>{block.alt || "题目插图"}</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center rounded-lg border bg-white p-4">
            {fullImageUrl ? (
              <img
                src={fullImageUrl}
                alt={block.alt || "题目插图"}
                className="max-h-[75vh] w-auto max-w-full object-contain"
              />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const MIN_TABLE_ZOOM = 40;
const MAX_TABLE_ZOOM = 180;

function QuestionTableGrid({
  block,
  formulas,
  blanks,
  onBlankClick,
}: {
  block: QuestionBlock;
  formulas?: Record<string, QuestionFormula>;
  blanks?: Record<number, BlankLabelInfo>;
  onBlankClick?: (blank: BlankLabelInfo) => void;
}) {
  const rows = block.rows ?? [];
  if (!rows.length) return null;
  const [header, ...body] = rows;
  const getAlign = (col: number): "left" | "center" | "right" => {
    const raw = block.align?.[col];
    if (raw === "center" || raw === "right") return raw;
    return "left";
  };

  return (
    <table className="q-table">
      <thead>
        <tr>
          {header.map((cell, col) => (
            <th key={col} style={{ textAlign: getAlign(col) }}>
              <QuestionRuns
                runs={cell}
                formulas={formulas}
                blanks={blanks}
                onBlankClick={onBlankClick}
              />
            </th>
          ))}
        </tr>
      </thead>
      {body.length > 0 && (
        <tbody>
          {body.map((row, r) => (
            <tr key={r}>
              {row.map((cell, col) => (
                <td key={col} style={{ textAlign: getAlign(col) }}>
                  <QuestionRuns
                    runs={cell}
                    formulas={formulas}
                    blanks={blanks}
                    onBlankClick={onBlankClick}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      )}
    </table>
  );
}

function QuestionTable({
  block,
  formulas,
  blanks,
  onBlankClick,
}: {
  block: QuestionBlock;
  formulas?: Record<string, QuestionFormula>;
  blanks?: Record<number, BlankLabelInfo>;
  onBlankClick?: (blank: BlankLabelInfo) => void;
}) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const stageRef = useRef<HTMLDivElement>(null);
  const tableWrapRef = useRef<HTMLDivElement>(null);

  const fitToWidth = useCallback(() => {
    const stage = stageRef.current;
    const wrap = tableWrapRef.current;
    if (!stage || !wrap) return;
    const tableEl = wrap.querySelector("table");
    if (!tableEl) return;
    const stageWidth = stage.clientWidth - 16;
    const tableWidth = tableEl.scrollWidth;
    if (stageWidth > 0 && tableWidth > 0) {
      const next = Math.min(
        100,
        Math.max(MIN_TABLE_ZOOM, Math.floor((zoom * stageWidth) / tableWidth)),
      );
      setZoom(next);
    }
  }, [zoom]);

  const handleViewerOpenChange = (nextOpen: boolean) => {
    setViewerOpen(nextOpen);
    if (!nextOpen) setZoom(100);
  };

  return (
    <>
      <div className="q-table-shell">
        <div className="q-table-scroll">
          <QuestionTableGrid
            block={block}
            formulas={formulas}
            blanks={blanks}
            onBlankClick={onBlankClick}
          />
        </div>
        <div className="flex justify-end border-t bg-muted/20 px-2 py-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 gap-1 px-2 text-xs text-muted-foreground"
            onClick={(event) => {
              event.stopPropagation();
              handleViewerOpenChange(true);
            }}
          >
            <Maximize2 className="h-3 w-3" />
            全屏
          </Button>
        </div>
      </div>

      <Dialog open={viewerOpen} onOpenChange={handleViewerOpenChange}>
        <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-[92vw]">
          <DialogHeader className="flex-row items-center justify-between gap-2 space-y-0 pr-8">
            <DialogTitle>表格查看</DialogTitle>
            <div className="flex items-center gap-1">
              <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={fitToWidth}>
                适宽
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-7 w-7"
                disabled={zoom <= MIN_TABLE_ZOOM}
                onClick={() => setZoom((z) => Math.max(MIN_TABLE_ZOOM, z - 10))}
                aria-label="缩小"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 min-w-12 px-1.5 text-xs tabular-nums"
                onClick={() => setZoom(100)}
              >
                {zoom}%
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-7 w-7"
                disabled={zoom >= MAX_TABLE_ZOOM}
                onClick={() => setZoom((z) => Math.min(MAX_TABLE_ZOOM, z + 10))}
                aria-label="放大"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </DialogHeader>
          <div ref={stageRef} className="min-h-0 flex-1 overflow-auto rounded-lg border p-2">
            <div ref={tableWrapRef} style={{ fontSize: `${(14 * zoom) / 100}px` }}>
              <QuestionTableGrid
                block={block}
                formulas={formulas}
                blanks={blanks}
                onBlankClick={(info) => {
                  setViewerOpen(false);
                  onBlankClick?.(info);
                }}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function QuestionContent({
  text,
  blocks,
  formulas,
  blanks,
  onBlankClick,
  compact = false,
  className,
}: {
  text: string;
  blocks?: QuestionBlock[];
  formulas?: Record<string, QuestionFormula>;
  blanks?: Record<number, BlankLabelInfo>;
  onBlankClick?: (blank: BlankLabelInfo) => void;
  compact?: boolean;
  className?: string;
}) {
  const effectiveBlocks = compact ? getCompactBlocks(blocks) : blocks;

  if (!effectiveBlocks?.length) {
    return (
      <div
        className={`q-content whitespace-pre-wrap break-words ${
          compact ? "q-content-compact" : ""
        } ${className ?? ""}`}
      >
        {text}
      </div>
    );
  }

  return (
    <div
      className={`q-content ${compact ? "q-content-compact" : ""} ${className ?? ""}`}
    >
      {effectiveBlocks.map((block, index) => {
        const blockClass = [
          "q-block",
          !compact && block.quote ? "q-quote" : "",
          !compact && block.indent ? "q-list" : "",
        ]
          .filter(Boolean)
          .join(" ");
        const indentStyle =
          !compact && block.indent
            ? { marginLeft: `${(block.indent - 1) * 1.1}em` }
            : undefined;

        return (
          <div key={index} className={blockClass} style={indentStyle}>
            {!compact && block.indent && block.prefix ? (
              <span className="q-prefix">{block.prefix}</span>
            ) : null}

            {block.type === "hr" ? (
              <hr className="q-rule" />
            ) : block.type === "figure" ? (
              <QuestionFigure block={block} />
            ) : block.type === "table" ? (
              <QuestionTable
                block={block}
                formulas={formulas}
                blanks={blanks}
                onBlankClick={onBlankClick}
              />
            ) : block.type === "code" ? (
              <pre className="q-code">
                <code>{block.code}</code>
              </pre>
            ) : block.type === "math" ? (
              compact ? (
                <QuestionRuns
                  runs={block.runs}
                  formulas={formulas}
                  blanks={blanks}
                />
              ) : (
                <div className="q-display-scroll">
                  <div className="q-display">
                    <QuestionRuns
                      runs={block.runs}
                      formulas={formulas}
                      blanks={blanks}
                    />
                  </div>
                </div>
              )
            ) : (
              <QuestionRuns
                runs={block.runs}
                formulas={formulas}
                blanks={blanks}
                onBlankClick={compact ? undefined : onBlankClick}
                className={
                  block.type === "heading"
                    ? `q-heading ${!compact && (block.level ?? 3) <= 2 ? "q-title" : ""}`
                    : undefined
                }
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
