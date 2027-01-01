import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBlankLabels,
  detectSharedOptionPool,
  formulaStyle,
  getCompactBlocks,
  getQuestionChanges,
  getQuestionOptionEntries,
  normalizeQuestionContent,
  parseCorrectOptionKeys,
  passageBlocks,
  stripOptionPrefix,
  summarizeQuestionContent,
} from "../src/lib/question-content.ts";

test("normalizeQuestionContent 仅接受版本 1 的预编译结构", () => {
  assert.equal(normalizeQuestionContent(null), undefined);
  assert.equal(normalizeQuestionContent({ version: 2 }), undefined);
  const valid = { version: 1, title: [{ type: "paragraph", runs: [{ text: "hello" }] }] };
  assert.deepEqual(normalizeQuestionContent(valid), valid);
});

test("formulaStyle 生成带基线对齐的 CSS mask 样式并复用对象缓存", () => {
  const formula = { tex: "x^2", svg: "<svg viewBox=\"0 0 1 1\"/>", width: 1.5, height: 1.1, depth: 0.2 };
  const s1 = formulaStyle(formula);
  const s2 = formulaStyle(formula);
  assert.equal(s1, s2);
  assert.equal(s1.width, "1.5em");
  assert.equal(s1.height, "1.1em");
  assert.equal(s1.verticalAlign, "-0.2em");
  assert.match(String(s1["--formula"]), /^url\("data:image\/svg\+xml,/);
});

test("parseCorrectOptionKeys 与 getQuestionOptionEntries 支持单选、多选、判断与文本匹配", () => {
  const multi = getQuestionOptionEntries({
    type: 1,
    options: ["A. TCP", "B. UDP", "C. HTTP", "D. QUIC"],
    answer: "ACD",
    content: { version: 1, options: { "0": [{ type: "paragraph", runs: [{ text: "A. TCP" }] }] } },
  });
  assert.deepEqual(
    multi.map((o) => [o.key, o.isCorrect]),
    [
      ["A", true],
      ["B", false],
      ["C", true],
      ["D", true],
    ],
  );
  assert.equal(multi[0].blocks?.length, 1);

  const judge = getQuestionOptionEntries({
    type: 3,
    options: [],
    answer: "错误",
  });
  assert.deepEqual(
    judge.map((o) => [o.key, o.text, o.isCorrect]),
    [
      ["A", "正确", false],
      ["B", "错误", true],
    ],
  );

  const byText = parseCorrectOptionKeys({
    type: 1,
    options: ["A. visit", "B. quiet"],
    answer: "quiet",
  });
  assert.deepEqual([...byText], ["B"]);
});

test("答案先匹配完整选项，再匹配有效编号，最后匹配去前缀文本", () => {
  const music = { type: 1, options: ["A. C", "B. E", "C. G", "D. A"], answer: "C" };
  assert.deepEqual([...parseCorrectOptionKeys(music)], ["C"]);
  assert.deepEqual([...parseCorrectOptionKeys({ ...music, answer: "A. C" })], ["A"]);
  assert.deepEqual([...parseCorrectOptionKeys({ ...music, options: ["C", "E", "G", "A"] })], ["A"]);
  assert.deepEqual([...parseCorrectOptionKeys({ ...music, answer: "AZ" })], []);
  const multi = { type: 4, id: 30, sort: 1, options: ["A. first", "B. AC", "C. last"], answer: "AC" };
  assert.deepEqual([...parseCorrectOptionKeys(multi)], ["A", "C"]);
  assert.equal(buildBlankLabels([multi])[1].label, "1 · AC");
  assert.equal(buildBlankLabels([music])[1].label, "1 · G");
});

test("编辑排序和状态时保留多行选项、题干缩进及父题关联", () => {
  const original = {
    project_id: 72, parent_id: 10, type: 4, title: "  题干", answer: "B", sort: 2, is_active: true,
    options: ["A. 第一行\n   **说明文字**", "B. 第二项"],
  };
  const next = { ...original, options: [...original.options], sort: 5, is_active: false };
  assert.deepEqual(getQuestionChanges(original, next), { sort: 5, is_active: false });
  const options = ["A. 第一行\n   **新说明**", "B. 第二项"];
  assert.deepEqual(getQuestionChanges(original, { ...original, options }), { options });
  assert.deepEqual(getQuestionChanges(original, { ...original, parent_id: null }), { parent_id: null });
});

test("detectSharedOptionPool 与 buildBlankLabels 正确识别选词填空共享词池与空位答案", () => {
  const options = ["A. visit", "B. quiet", "C. left", "D. far", "E. went", "F. keep"];
  const subs = [
    { id: 101, project_id: 1, parent_id: 100, type: 1, title: "第 1 空", options, answer: "A", sort: 1, is_active: true, created_at: "", updated_at: "" },
    { id: 102, project_id: 1, parent_id: 100, type: 1, title: "第 2 空", options, answer: "B", sort: 2, is_active: true, created_at: "", updated_at: "" },
  ];
  const pool = detectSharedOptionPool(subs);
  assert.ok(pool);
  assert.equal(pool.isWordBank, true);
  assert.deepEqual(
    pool.items.map((item) => [item.key, item.text]),
    [
      ["A", "visit"],
      ["B", "quiet"],
      ["C", "left"],
      ["D", "far"],
      ["E", "went"],
      ["F", "keep"],
    ],
  );

  const blanks = buildBlankLabels(subs);
  assert.equal(blanks?.[1].label, "1 · visit");
  assert.equal(blanks?.[2].label, "2 · quiet");
  assert.equal(blanks?.[2].subId, 102);
});

test("共享选项按小程序的数量、词数、长度和标点规则分类，保留公式块", () => {
  const poolFor = (text, count = 6) => {
    const options = [text, "B. two", "C. three", "D. four", "E. five", "F. six"].slice(0, count);
    const sub = { type: 1, options };
    return detectSharedOptionPool([sub, sub]);
  };
  assert.equal(poolFor("A. one", 5), null);
  assert.equal(poolFor("A. one two three four five").isWordBank, false);
  assert.equal(poolFor("A. a sentence.").isWordBank, false);
  assert.equal(poolFor("A. " + "x".repeat(31)).isWordBank, false);
  const sub = {
    type: 4, options: ["A. $x$", "B", "C", "D", "E", "F"],
    content: { options: { 0: [{ type: "paragraph", runs: [{ text: "A. " }, { math: "m0" }] }] }, formulas: { m0: { tex: "x" } } },
  };
  const first = detectSharedOptionPool([sub, sub]).items[0];
  assert.deepEqual(first.blocks[0].runs, [{ math: "m0" }]);
  assert.equal(first.formulas.m0.tex, "x");
});

test("stripOptionPrefix、passageBlocks、summarizeQuestionContent 与 getCompactBlocks 行为正确", () => {
  assert.equal(stripOptionPrefix("A. 文本", "A"), "文本");
  assert.equal(stripOptionPrefix("A. 文本", "B"), "A. 文本");

  const stripped = passageBlocks([{ type: "paragraph", runs: [{ text: "A. $x$" }, { math: "m0" }] }], "A");
  assert.equal(stripped?.[0].runs?.[0].text, "$x$");

  const content = {
    version: 1,
    title: [
      { type: "figure", src: "/images/a.png" },
      { type: "paragraph", runs: [{ text: "题干" }] },
      { type: "table", rows: [[[{ text: "h" }]]] },
    ],
    answer: [{ type: "code", code: "x = 1" }],
    formulas: { m0: { tex: "x", svg: "<svg/>", width: 1, height: 1, depth: 0 } },
  };
  assert.deepEqual(summarizeQuestionContent(content), {
    hasFigure: true,
    hasTable: true,
    hasCode: true,
    hasMath: true,
  });
  const compact = getCompactBlocks(content.title);
  assert.equal(compact?.length, 1);
  assert.equal(compact?.[0].type, "paragraph");
});
