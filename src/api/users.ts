import client, { unwrap } from "./client";
import type { BindLimitRecord, PaginatedResult, UserAuthDetail, UserFeatureInfo } from "@/types/api";

export function getUser(id: number) {
  return unwrap<UserAuthDetail>(client.get(`/admin/users/${id}`));
}

export function logoutUserSession(id: number, sid: string) {
  return unwrap<{ message: string }>(client.post(`/admin/users/${id}/sessions/${sid}/logout`));
}

export function banUser(id: number, data: { reason?: string; duration_seconds?: number }) {
  return unwrap<{ message: string }>(client.post(`/admin/users/${id}/ban`, data));
}

export function unbanUser(id: number) {
  return unwrap<{ message: string }>(client.post(`/admin/users/${id}/unban`));
}

export function kickUser(id: number) {
  return unwrap<{ message: string }>(client.post(`/admin/users/${id}/kick`));
}

export function getUserFeatures(id: number) {
  return unwrap<UserFeatureInfo[]>(client.get(`/admin/users/${id}/features`));
}

export function setLoginCredentials(id: number, data: { phone: string; password: string }) {
  return unwrap<{ message: string }>(client.put(`/admin/users/${id}/login-credentials`, data));
}

export function listBindLimitRecords(params?: {
  keyword?: string;
  page?: number;
  page_size?: number;
}) {
  return unwrap<PaginatedResult<BindLimitRecord>>(
    client.get("/admin/users/bind-limit-records", { params }),
  );
}

export function resetUserBindCount(id: number) {
  return unwrap<{ message: string }>(client.post(`/admin/users/${id}/bind-count/reset`));
}

export function resetUserCourseTableBindCount(id: number) {
  return resetUserBindCount(id);
}
