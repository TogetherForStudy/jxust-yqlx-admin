import assert from "node:assert/strict";
import test from "node:test";
import { trendPoints } from "../src/pages/log-management/trend-data.ts";

const period = {
  minutes: 2, requests: 240, peak_qps: 15, peak_at: "2026-12-30 09:12:19",
  client_errors: 5, server_errors: 1, slow: 1,
  mcp: { requests: 60, client_errors: 0, server_errors: 0, slow: 12 },
};

test("全站 QPS 按已归档秒数计入 MCP，业务和 MCP 的错误、慢请求分别统计", () => {
  const daily = [
    { ...period, day: "2026-12-30" },
    { ...period, day: "2026-12-31", mcp: undefined },
  ];
  const [point, legacy] = trendPoints({ daily });
  assert.equal(point.values.average, 2.5);
  assert.equal(point.values.peak, 15);
  assert.equal(point.peakAt, "09:12:19");
  assert.equal(point.values.errorRate, 2.5);
  assert.equal(point.values.slow, 1);
  assert.equal(legacy.values.average, 2);
  const [mcp] = trendPoints({ daily }, "mcp");
  assert.equal(mcp.values.requests, 60);
  assert.equal(mcp.values.slow, 12);
  assert.equal(mcp.values.errorRate, 0);
});

test("分时图保留 24 个位置，缺档、零请求和缺少人数去重数据分别处理", () => {
  const points = trendPoints({
    daily: [{ day: "2026-12-30" }],
    hourly: [
      { hour: 3, minutes: 60, requests: 0, peak_qps: 0, reviewers: 0 },
      { ...period, hour: 9, reviewers: null },
    ],
  });
  assert.equal(points.length, 24);
  assert.equal(points[2].values.average, undefined);
  assert.equal(points[3].values.average, 0);
  assert.equal(points[3].values.peak, 0);
  assert.equal(points[3].values.errorRate, null);
  assert.equal(points[3].values.reviewers, 0);
  assert.equal(points[9].label, "09:00");
  assert.equal(points[9].values.reviewers, null);
  assert.equal(points[9].day, undefined);
});

test("缺少日归档时保留业务库统计，同时禁用该日分时入口", () => {
  const [missing, archived] = trendPoints({ daily: [
    { day: "2026-12-29", minutes: 0, peak_qps: 0, active: 12, signups: 0, accuracy: 86.5 },
    { ...period, day: "2026-12-30" },
  ] });
  assert.equal(missing.values.peak, undefined);
  assert.equal(missing.values.active, 12);
  assert.equal(missing.values.signups, 0);
  assert.equal(missing.values.accuracy, 86.5);
  assert.equal(missing.day, undefined);
  assert.equal(archived.day, "2026-12-30");
});

test("小程序仅使用有来源的分钟，全站含 MCP，旧分钟保留刷题统计", () => {
  const data = {
    daily: [{ day: "2026-12-31" }],
    hourly: [
      { ...period, hour: 1, reviewers: 2 },
      {
        ...period, hour: 2,
        site: { minutes: 2, requests: 300, peak_qps: 36, peak_at: "2026-12-31 02:21:06", client_errors: 14, server_errors: 1 },
        mini_program: { minutes: 1, requests: 30, peak_qps: 7, peak_at: "2026-12-31 02:21:09", client_errors: 0, server_errors: 0 },
      },
    ],
  };
  const [, old, wx] = trendPoints(data, "mini_program");
  assert.equal(old.values.peak, undefined);
  assert.equal(old.values.requests, undefined);
  assert.equal(old.values.reviewers, 2);
  assert.equal(wx.values.average, 0.5);
  assert.equal(wx.values.peak, 7);
  assert.equal(wx.peakAt, "02:21:09");
  assert.equal(wx.values.errorRate, 0);
  const site = trendPoints(data, "site")[2];
  assert.equal(site.values.average, 2.5);
  assert.equal(site.values.peak, 36);
  assert.equal(site.peakAt, "02:21:06");
  assert.equal(site.values.errorRate, 5);
});
