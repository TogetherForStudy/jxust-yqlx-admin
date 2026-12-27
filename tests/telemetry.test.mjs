import assert from "node:assert/strict";
import test from "node:test";
import { scheduleCacheRate } from "../src/pages/telemetry-metrics.ts";

test("兼容历史命中，内存、磁盘、版本检查和离线回退均只记一次", () => {
  const sources = ["cache_hit", "memory_hit", "disk_hit", "version_hit", "offline_fallback"];
  const actions = sources.map((key) => ({ key, count: 1 }));
  actions.push({ key: "network_sync", count: 1 }, { key: "week_switch", count: 10 });
  assert.equal(scheduleCacheRate(actions), 83.3);
  assert.equal(scheduleCacheRate([{ key: "cache_hit", count: 2 }]), 100);
});

test("区分没有加载记录和零命中率", () => {
  assert.equal(scheduleCacheRate([]), null);
  assert.equal(scheduleCacheRate([{ key: "weekend_toggle", count: 1 }]), null);
  assert.equal(scheduleCacheRate([{ key: "network_sync", count: 2 }]), 0);
});
