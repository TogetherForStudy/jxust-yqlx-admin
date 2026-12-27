import client, { unwrap } from "./client";
import type { PaginatedResult } from "@/types/api";

export interface MealAvailability {
  lunch_available: boolean;
  dinner_available: boolean;
  supper_available: boolean;
}

export interface MealInput extends MealAvailability {
  campus: string;
  name: string;
  location: string;
  tip: string;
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
  q?: string;
} & Partial<MealAvailability>) {
  return unwrap<PaginatedResult<MealStats>>(client.get("/admin/meals", { params }));
}

export function createMeal(input: MealInput) {
  return unwrap<Meal>(client.post("/admin/meals", input));
}

export function updateMeal(id: number, input: MealInput) {
  return unwrap<Meal>(client.put(`/admin/meals/${id}`, input));
}

type MealStatusChange = Partial<MealAvailability & Pick<Meal, "enabled">>;

export function setMealStatus({ id, ...changes }: { id: number } & MealStatusChange) {
  return unwrap<MealStatusChange>(client.put(`/admin/meals/${id}/status`, changes));
}
