import axios from "axios";
import { useAuthStore } from "@/hooks/use-auth";
import type { ApiResponse, LoginRequest, LoginResponse } from "@/types/api";

function resolveApiBaseURL() {
  const raw = import.meta.env.VITE_API_BASE_URL?.trim() || "https://wx.ntrun.com";
  const url = new URL(raw, window.location.origin);
  // 本地 Vite 和 API 使用同一回环主机，允许开发环境的 SameSite=Strict Cookie。
  const local = ["localhost", "127.0.0.1"];
  if (import.meta.env.DEV && local.includes(url.hostname) && local.includes(window.location.hostname)) {
    url.hostname = window.location.hostname;
  }
  const base = url.href.replace(/\/+$/, "");
  return /\/api\/v\d+$/.test(base) ? base : base + "/api/v0";
}

export const API_BASE_URL = resolveApiBaseURL();

// 标签页之间只通知登录状态变化，各自清除旧账号的访问凭据和业务缓存。
const tabs = window.BroadcastChannel ? new BroadcastChannel("jxust-admin-session") : null;
tabs?.addEventListener("message", () => useAuthStore.getState().clearAuth());

// 只有这三个固定地址使用浏览器 Cookie。跨标签页串行轮换一次性续签凭据。
async function browserPost<T>(action: "login" | "refresh" | "logout", data?: LoginRequest) {
  const { version, token } = useAuthStore.getState();
  const send = async () => {
    if (useAuthStore.getState().version !== version) throw new Error("登录状态已变化");
    const { data: body } = await axios.post<ApiResponse<T>>(
      API_BASE_URL + "/admin/auth/browser/" + action,
      data ?? {},
      {
        timeout: 15000,
        withCredentials: true,
        headers: {
          "X-Requested-With": "XMLHttpRequest",
          ...(action === "logout" && token ? { Authorization: "Bearer " + token } : {}),
        },
      },
    );
    if (useAuthStore.getState().version !== version) throw new Error("登录状态已变化");
    if (body.StatusCode !== 0) throw new Error(body.StatusMessage || "认证失败");
    return body.Result;
  };
  try {
    return await (navigator.locks ? navigator.locks.request("jxust-admin-session", send) : send());
  } catch (error) {
    if (!axios.isAxiosError(error)) throw error;
    // Axios 原始异常含密码、请求头等，仅向调用方传递业务提示和 HTTP 状态。
    const status = error.response?.status;
    const retryAfter = Number(error.response?.headers?.["retry-after"]);
    if (action === "login" && status === 429 && Number.isInteger(retryAfter) && retryAfter > 0) {
      const wait = retryAfter >= 60 ? Math.ceil(retryAfter / 60) + " 分钟" : retryAfter + " 秒";
      throw Object.assign(new Error(`登录尝试过于频繁，请在 ${wait} 后重试`), { status });
    }
    const message = error.response?.data?.StatusMessage || "认证服务暂时不可用，请稍后重试";
    throw Object.assign(new Error(message), { status });
  }
}

function unauthorized(error: unknown) {
  return error instanceof Error && "status" in error && error.status === 401;
}

export async function login(data: LoginRequest) {
  const result = await browserPost<LoginResponse>("login", data);
  useAuthStore.getState().setAuth(result);
  tabs?.postMessage("login");
}

let pending: { version: number; promise: Promise<string> } | undefined;

async function renew() {
  const { user, version, setAuth, clearAuth } = useAuthStore.getState();
  try {
    const result = await browserPost<LoginResponse>("refresh");
    if (version !== useAuthStore.getState().version) throw new Error("登录状态已变化");
    // 其他标签页可能已切换账号，不能用新账号重放旧账号的写请求。
    if (user && result.user_info.id !== user.id) {
      clearAuth();
      throw new Error("管理员账号已变化，请重新登录");
    }
    setAuth(result, true);
    return result.token;
  } catch (error) {
    if (unauthorized(error) && version === useAuthStore.getState().version) clearAuth();
    throw error;
  }
}

export function refreshSession() {
  const { version } = useAuthStore.getState();
  if (pending?.version === version) return pending.promise;
  const promise = renew().finally(() => {
    if (pending?.promise === promise) pending = undefined;
  });
  pending = { version, promise };
  return promise;
}

export async function restoreSession() {
  try {
    await refreshSession();
  } catch (error) {
    if (!unauthorized(error)) throw error;
  }
}

export async function logout() {
  const { version, clearAuth } = useAuthStore.getState();
  try {
    await browserPost("logout");
  } catch (error) {
    if (!unauthorized(error) || version !== useAuthStore.getState().version) throw error;
    await refreshSession();
    await browserPost("logout");
  }
  if (version === useAuthStore.getState().version) {
    clearAuth();
    tabs?.postMessage("logout");
  }
}
