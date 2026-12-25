import { useQuery } from "@tanstack/react-query";
import { getConfig } from "@/api/config";

export function useMealTips() {
  return useQuery({
    queryKey: ["configs", "mealTips"],
    queryFn: async () => {
      const { value } = await getConfig("mealTips");
      const data: unknown = typeof value === "string" ? JSON.parse(value) : value;
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("同学建议配置格式有误");
      }

      const tips: Record<string, string> = {};
      for (const [id, tip] of Object.entries(data)) {
        if (typeof tip === "string") tips[id] = tip.trim();
      }
      return tips;
    },
  });
}
