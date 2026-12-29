import type { TelemetryClientErrorModals, TelemetryNamedCount } from "../types/api";

const TECHNICAL_ERRORS = new Set(["network", "timeout", "http_4xx", "http_5xx"]);

export function classifyModals(modal: TelemetryClientErrorModals) {
  const types = modal.by_error_type.filter(({ key }) => TECHNICAL_ERRORS.has(key));
  const technical = types.reduce((sum, entry) => sum + entry.count, 0);
  const business = modal.by_error_type.find(({ key }) => key === "biz")?.count ?? 0;
  // 旧接口仅提供业务码排行，缺失的业务码无法推断为绑定上限。
  const limit = modal.bind_limit_count ?? modal.top_biz_codes?.find(({ key }) => key === "22005")?.count ?? 0;
  const bindLimit = Math.min(business, limit);
  return {
    technical,
    types,
    bindLimit,
    otherBusiness: business - bindLimit,
    unknown: Math.max(0, modal.total - technical - business),
  };
}

// 老客户端统一上报 cache_hit。每次成功交付课表恰好计入一种来源。
const CACHE_SOURCES = new Set(["cache_hit", "memory_hit", "disk_hit", "version_hit", "offline_fallback"]);

export function scheduleCacheRate(actions: TelemetryNamedCount[]): number | null {
  let hits = 0;
  let syncs = 0;
  for (const { key, count } of actions) {
    if (CACHE_SOURCES.has(key)) hits += count;
    if (key === "network_sync") syncs += count;
  }
  const total = hits + syncs;
  return total ? Math.round((hits / total) * 1000) / 10 : null;
}
