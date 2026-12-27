import type { TelemetryNamedCount } from "../types/api";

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
