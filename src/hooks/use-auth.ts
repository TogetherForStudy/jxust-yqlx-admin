import { create } from "zustand";
import type { LoginResponse, UserProfile } from "@/types/api";

// 升级时移除旧版明文登录态。浏览器禁用本地存储时也可以使用内存登录态。
try {
  for (const key of ["token", "refresh_token", "user_info"]) {
    localStorage.removeItem(key);
  }
} catch {
  // 浏览器隐私设置可能禁止访问 localStorage。
}

interface AuthState {
  token: string | null;
  user: UserProfile | null;
  version: number;
  setAuth: (result: LoginResponse, renewing?: boolean) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  version: 0,
  setAuth: (result, renewing = false) => set((state) => ({
    token: result.token,
    user: result.user_info,
    version: renewing ? state.version : state.version + 1,
  })),
  clearAuth: () => set((state) => ({ token: null, user: null, version: state.version + 1 })),
}));
