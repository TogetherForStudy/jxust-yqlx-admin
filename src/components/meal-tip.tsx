export function MealTip({ text }: { text: string }) {
  if (!text) return null;
  return (
    <p className="mt-1 text-xs leading-5 whitespace-pre-line wrap-anywhere text-muted-foreground">
      <span className="mr-1.5 font-medium text-foreground">同学建议</span>{text}
    </p>
  );
}
