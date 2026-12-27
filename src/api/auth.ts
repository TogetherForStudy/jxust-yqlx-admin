import client, { unwrap } from "./client";
import type { AuthSession } from "@/types/api";
import { useAuthStore } from "@/hooks/use-auth";

export { login, logout } from "./session";

export async function logoutAll() {
  const result = await unwrap<{ message: string }>(client.post("/auth/logout-all"));
  useAuthStore.getState().clearAuth();
  return result;
}

export function getUserSessions() {
  return unwrap<AuthSession[]>(client.get("/auth/sessions"));
}

export function logoutSession(sid: string) {
  return unwrap<{ message: string }>(client.post(`/auth/sessions/${sid}/logout`));
}
