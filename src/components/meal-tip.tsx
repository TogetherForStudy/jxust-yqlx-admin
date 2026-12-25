import { Button } from "@/components/ui/button";

export function MealTip({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p className="mt-1 text-xs leading-5 whitespace-pre-line wrap-anywhere text-muted-foreground">
      <span className="mr-1.5 font-medium text-foreground">同学建议</span>{text}
    </p>
  );
}

export function MealTipsError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
      同学建议加载失败
      <Button variant="link" size="sm" onClick={onRetry}>重试</Button>
    </div>
  );
}
