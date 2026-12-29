import assert from "node:assert/strict";
import test from "node:test";
import { classifyModals, scheduleCacheRate } from "../src/pages/telemetry-metrics.ts";

test("历史弹窗按业务码区分绑定上限和技术异常", () => {
  const network = { key: "network", count: 21 };
  const result = classifyModals({
    total: 31,
    by_error_type: [network, { key: "biz", count: 10 }],
    top_biz_codes: [{ key: "22005", count: 10 }],
  });
  assert.deepEqual(result, { technical: 21, types: [network], bindLimit: 10, otherBusiness: 0, unknown: 0 });
});

test("业务码排行截断时使用完整统计，其他业务错误和未知类型独立计数", () => {
  const modal = {
    total: 8,
    by_error_type: [{ key: "timeout", count: 2 }, { key: "biz", count: 5 }, { key: "other", count: 1 }],
    top_biz_codes: [{ key: "11003", count: 4 }],
  };
  const result = classifyModals({ ...modal, bind_limit_count: 1 });
  assert.equal(result.technical, 2);
  assert.equal(result.bindLimit, 1);
  assert.equal(result.otherBusiness, 4);
  assert.equal(result.unknown, 1);
  assert.equal(classifyModals(modal).otherBusiness, 5);
});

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
