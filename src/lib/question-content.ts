import type { CSSProperties } from "react";
import type { QuestionPayload } from "../api/questions.ts";
import type {
  QuestionBlock,
  QuestionContent,
  QuestionFormula,
  QuestionItem,
} from "../types/api.ts";

export const QUESTION_CONTENT_VERSION = 1;

export function getQuestionChanges(original: QuestionItem, next: QuestionPayload): Partial<QuestionPayload> {
  const changes: Partial<QuestionPayload> = {};
  if (original.parent_id !== next.parent_id) changes.parent_id = next.parent_id;
  if (original.type !== next.type) changes.type = next.type;
  if (original.title !== next.title) changes.title = next.title.trim();
  if (original.answer !== next.answer) changes.answer = next.answer.trim();
  if (original.sort !== next.sort) changes.sort = next.sort;
  if (original.is_active !== next.is_active) changes.is_active = next.is_active;
  if (next.type === 1 || next.type === 4) {
    if (original.options.length !== next.options.length || next.options.some((opt, i) => opt !== original.options[i])) {
      changes.options = next.options;
    }
  }
  return changes;
}

const formulaStyleCache = new WeakMap<QuestionFormula, CSSProperties>();

export function formulaStyle(formula: QuestionFormula): CSSProperties {
  const cached = formulaStyleCache.get(formula);
  if (cached) return cached;
  const style = {
    width: `${formula.width}em`,
    height: `${formula.height}em`,
    verticalAlign: `${-formula.depth}em`,
    "--formula": `url("data:image/svg+xml,${encodeURIComponent(formula.svg)}")`,
  } as CSSProperties;
  formulaStyleCache.set(formula, style);
  return style;
}

export function normalizeQuestionContent(raw: unknown): QuestionContent | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const candidate = raw as Partial<QuestionContent>;
  if (candidate.version !== QUESTION_CONTENT_VERSION) return undefined;
  return candidate as QuestionContent;
}

const OPTION_PREFIX = /^(?:([A-Z])\s*[.．、:：)）]|[（(]([A-Z])[)）])\s*/;

export function stripOptionPrefix(text: string, key: string): string {
  return text.replace(OPTION_PREFIX, (prefix, letter, enclosed) =>
    (letter || enclosed) === key ? "" : prefix,
  );
}

export function passageBlocks(
  blocks: QuestionBlock[] | undefined,
  key: string,
): QuestionBlock[] | undefined {
  if (!blocks?.length) return blocks;
  const first = blocks[0];
  const run = first?.runs?.[0];
  if (!run?.text) return blocks;
  const text = stripOptionPrefix(run.text, key);
  const runs = first.runs ? first.runs.slice(1) : [];
  if (text) runs.unshift({ ...run, text });
  return runs.length ? [{ ...first, runs }, ...blocks.slice(1)] : blocks.slice(1);
}

const TRUE_JUDGMENT = /^(?:正确|是|对|true|yes|t|a)$/i;
const FALSE_JUDGMENT = /^(?:错误|否|错|false|no|f|b)$/i;

export function parseCorrectOptionKeys(
  item: Pick<QuestionItem, "type" | "options" | "answer">,
  resolvedOptions?: string[],
): Set<string> {
  const options = resolvedOptions ?? (item.type === 3 && !item.options?.length ? ["正确", "错误"] : item.options ?? []);
  const answer = (item.answer ?? "").trim();
  const keys = new Set<string>();
  if (!answer || !options.length) return keys;

  if (item.type === 3) {
    if (TRUE_JUDGMENT.test(answer)) {
      keys.add("A");
      return keys;
    }
    if (FALSE_JUDGMENT.test(answer)) {
      keys.add("B");
      return keys;
    }
  }

  // 先匹配完整原文。答案 C 是第三项的编号，不能先命中第一项「A. C」。
  const exactIndex = options.findIndex((opt) => opt.trim() === answer);
  if (exactIndex >= 0) {
    keys.add(String.fromCharCode(65 + exactIndex));
    return keys;
  }

  const compact = answer.toUpperCase().replace(/[\s,，、;；/]+/g, "");
  if (/^[A-Z]+$/.test(compact) && [...compact].every((ch) => ch.charCodeAt(0) - 65 < options.length)) {
    return new Set(compact);
  }
  const textIndex = options.findIndex((opt, index) =>
    stripOptionPrefix(opt.trim(), String.fromCharCode(65 + index)) === answer,
  );
  if (textIndex >= 0) keys.add(String.fromCharCode(65 + textIndex));
  return keys;
}

export interface QuestionOptionEntry {
  key: string;
  index: number;
  text: string;
  blocks?: QuestionBlock[];
  isCorrect: boolean;
}

export function getQuestionOptionEntries(
  item: Pick<QuestionItem, "type" | "options" | "answer" | "content">,
): QuestionOptionEntry[] {
  const rawOptions =
    item.type === 3 && !(item.options && item.options.length)
      ? ["正确", "错误"]
      : item.options ?? [];
  if (!rawOptions.length) return [];
  const correctKeys = parseCorrectOptionKeys(item, rawOptions);
  return rawOptions.map((text, index) => {
    const key = String.fromCharCode(65 + index);
    return {
      key,
      index,
      text,
      blocks: item.content?.options?.[String(index)],
      isCorrect: correctKeys.has(key),
    };
  });
}

export interface SharedOptionPoolItem {
  key: string;
  text: string;
  blocks?: QuestionBlock[];
  formulas?: Record<string, QuestionFormula>;
}

export interface SharedOptionPool {
  isWordBank: boolean;
  items: SharedOptionPoolItem[];
}

export function detectSharedOptionPool(
  subQuestions?: QuestionItem[],
): SharedOptionPool | null {
  if (!subQuestions || subQuestions.length < 2) return null;
  const first = subQuestions[0];
  const base = first.options;
  if (!Array.isArray(base) || base.length < 6) return null;
  const same = subQuestions.every(
    (sub) =>
      Array.isArray(sub.options) &&
      sub.options.length === base.length &&
      sub.options.every((opt, i) => opt === base[i]),
  );
  if (!same) return null;

  const items: SharedOptionPoolItem[] = base.map((raw, index) => {
    const key = String.fromCharCode(65 + index);
    const rawBlocks = first.content?.options?.[String(index)];
    return {
      key,
      text: stripOptionPrefix(raw.trim(), key),
      blocks: passageBlocks(rawBlocks, key),
      formulas: first.content?.formulas,
    };
  });

  const isWordBank = items.every(
    ({ text }) => text.length <= 30 && text.split(/\s+/).length <= 4 && !/[。！？.!?]/.test(text),
  );
  return { isWordBank, items };
}

export interface BlankLabelInfo {
  index: number;
  subId: number;
  number: number;
  label: string;
}

export function buildBlankLabels(
  subQuestions?: QuestionItem[],
): Record<number, BlankLabelInfo> | undefined {
  if (!subQuestions?.length) return undefined;
  const labels: Record<number, BlankLabelInfo> = {};
  subQuestions.forEach((sub, index) => {
    const number = sub.sort || index + 1;
    let answerHint = "";
    if (sub.type === 1 || sub.type === 3 || sub.type === 4) {
      const entries = getQuestionOptionEntries(sub);
      const correct = entries.filter((entry) => entry.isCorrect);
      if (correct.length === 1) {
        const clean = stripOptionPrefix(correct[0].text, correct[0].key);
        answerHint =
          clean && clean.length <= 20 && !sub.content?.options
            ? clean
            : correct[0].key;
      } else if (correct.length > 1) {
        answerHint = correct.map((entry) => entry.key).join("");
      }
    }
    labels[number] = {
      index,
      subId: sub.id,
      number,
      label: answerHint ? `${number} · ${answerHint}` : String(number),
    };
  });
  return labels;
}

export interface ContentMediaSummary {
  hasFigure: boolean;
  hasTable: boolean;
  hasCode: boolean;
  hasMath: boolean;
}

export function summarizeQuestionContent(
  content?: QuestionContent,
): ContentMediaSummary {
  const summary: ContentMediaSummary = {
    hasFigure: false,
    hasTable: false,
    hasCode: false,
    hasMath: Boolean(content?.formulas && Object.keys(content.formulas).length > 0),
  };
  if (!content) return summary;

  const visit = (blocks?: QuestionBlock[]) => {
    if (!blocks) return;
    for (const block of blocks) {
      if (block.type === "figure") summary.hasFigure = true;
      else if (block.type === "table") summary.hasTable = true;
      else if (block.type === "code") summary.hasCode = true;
      else if (block.type === "math") summary.hasMath = true;
    }
  };

  visit(content.title);
  visit(content.answer);
  if (content.options) {
    for (const blocks of Object.values(content.options)) {
      visit(blocks);
    }
  }
  return summary;
}

export function getCompactBlocks(
  blocks?: QuestionBlock[],
): QuestionBlock[] | undefined {
  if (!blocks?.length) return undefined;
  const textLike = blocks.filter(
    (block) =>
      block.type === "paragraph" ||
      block.type === "heading" ||
      block.type === "math",
  );
  if (!textLike.length) return undefined;
  return textLike.slice(0, 1);
}
