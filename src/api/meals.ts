import client, { unwrap } from "./client";
import type { PaginatedResult } from "@/types/api";

export interface MealInput {
  campus: string;
  name: string;
  location: string;
  tip: string;
  supper_available: boolean;
}

export interface Meal extends MealInput {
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
  supper_available?: boolean;
  q?: string;
}) {
  return unwrap<PaginatedResult<MealStats>>(client.get("/admin/meals", { params }));
}

export function createMeal(input: MealInput) {
  return unwrap<Meal>(client.post("/admin/meals", input));
}

export function updateMeal(id: number, input: MealInput) {
  return unwrap<Meal>(client.put(`/admin/meals/${id}`, input));
}

type MealStatusChange = Pick<Meal, "enabled"> | Pick<Meal, "supper_available">;

export function setMealStatus({ id, ...changes }: { id: number } & MealStatusChange) {
  return unwrap<MealStatusChange>(client.put(`/admin/meals/${id}/status`, changes));
}
