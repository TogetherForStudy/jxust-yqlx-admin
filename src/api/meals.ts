import client, { unwrap } from "./client";
import type { PaginatedResult } from "@/types/api";

export interface MealInput {
  campus: string;
  name: string;
  location: string;
}

interface Meal extends MealInput {
  id: number;
  enabled: boolean;
}

interface MealStats extends Meal {
  likes: number;
  dislikes: number;
}

export function listMeals(params: {
  page: number;
  size: number;
  campus?: string;
  enabled?: boolean;
  q?: string;
}) {
  return unwrap<PaginatedResult<MealStats>>(client.get("/admin/meals", { params }));
}

export function createMeal(input: MealInput) {
  return unwrap<Meal>(client.post("/admin/meals", input));
}

export function setMealStatus({ id, enabled }: Pick<Meal, "id" | "enabled">) {
  return unwrap<{ enabled: boolean }>(client.put(`/admin/meals/${id}/status`, { enabled }));
}
