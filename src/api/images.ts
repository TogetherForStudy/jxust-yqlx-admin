import client, { unwrap } from "./client";
import type { ManagedImage, PaginatedResult } from "@/types/api";

export function listImages(params?: { q?: string; page?: number; size?: number }) {
  return unwrap<PaginatedResult<ManagedImage>>(client.get("/admin/images", { params }));
}

export function getImage(id: number) {
  return unwrap<ManagedImage>(client.get(`/admin/images/${id}`));
}

export function signImage(uri: string, expireSeconds = 7200) {
  return unwrap<{ sign: string; expire_at: number; signed_url: string }>(
    client.post("/images/sign", { uri, expire_seconds: expireSeconds }),
  );
}

export function uploadImage(file: File, note?: string) {
  const form = new FormData();
  form.append("file", file);
  if (note?.trim()) {
    form.append("note", note.trim());
  }
  return unwrap<ManagedImage>(
    client.post("/admin/images", form, {
      timeout: 60000,
    }),
  );
}

export function updateImage(id: number, data: { note?: string; original_name?: string }) {
  return unwrap<ManagedImage>(client.put(`/admin/images/${id}`, data));
}

export function deleteImage(id: number) {
  return unwrap<string>(client.delete(`/admin/images/${id}`));
}
