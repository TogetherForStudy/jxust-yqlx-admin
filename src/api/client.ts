import axios, { type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/hooks/use-auth";
import type { ApiResponse } from "@/types/api";
import { API_BASE_URL, refreshSession } from "./session";

export { API_BASE_URL };

type AuthRequest = InternalAxiosRequestConfig & { sessionVersion?: number; retried?: boolean };

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

client.interceptors.request.use(async (config: AuthRequest) => {
  if (config.baseURL !== API_BASE_URL || !config.url?.startsWith("/") || /^\/[/\\]/.test(config.url)) {
    throw new Error("请求地址不属于当前 API");
  }
  const session = useAuthStore.getState();
  config.sessionVersion ??= session.version;
  if (config.sessionVersion !== session.version) throw new Error("登录状态已变化");
  // 仪表盘并发查询共享一次续签，避免页面恢复时整批以过期凭据发送。
  if (!config.retried && session.token && session.expiresAt > 0 && session.expiresAt <= Date.now() / 1000 + 30) {
    await refreshSession();
  }
  const { token, version } = useAuthStore.getState();
  if (config.sessionVersion !== version) throw new Error("登录状态已变化");
  if (token) config.headers.Authorization = "Bearer " + token;
  if (config.data instanceof FormData) delete config.headers["Content-Type"];
  return config;
});

client.interceptors.response.use(
  (response) => {
    if ((response.config as AuthRequest).sessionVersion !== useAuthStore.getState().version) {
      throw new Error("登录状态已变化");
    }
    const data = response.data as ApiResponse<unknown>;
    if (data.StatusCode !== undefined && data.StatusCode !== 0) {
      throw new ApiError(data.StatusCode, data.StatusMessage, data.RequestId);
    }
    return response;
  },
  async (error) => {
    if (!axios.isAxiosError(error)) throw error;
    const original = error.config as AuthRequest | undefined;
    const { token, version } = useAuthStore.getState();
    if (error.response?.status === 401 && original?.sessionVersion === version && token && !original.retried) {
      original.retried = true;
      // 同一批请求中迟到的 401 直接使用已轮换的访问凭据。
      if (original.headers.Authorization === "Bearer " + token) await refreshSession();
      return client(original);
    }
    let body = error.response?.data;
    // 附件下载失败时，浏览器也会把 JSON 错误响应封装成 Blob。
    if (body instanceof Blob && body.type.includes("application/json")) {
      body = await new Response(body).json().catch(() => null);
    }
    if (body?.StatusMessage) {
      throw new ApiError(body.StatusCode ?? -1, body.StatusMessage, body.RequestId ?? "");
    }
    throw new Error(error.message || "请求失败");
  },
);

export class ApiError extends Error {
  statusCode: number;
  requestId: string;

  constructor(statusCode: number, message: string, requestId: string) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.requestId = requestId;
  }
}

/** Extract .data.Result from the envelope */
export async function unwrap<T>(promise: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  const res = await promise;
  return res.data.Result;
}

export default client;
