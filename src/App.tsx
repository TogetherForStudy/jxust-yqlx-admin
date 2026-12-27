import { useEffect, useState } from "react";
import { RouterProvider } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { QueryClient } from "@tanstack/query-core";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/hooks/use-auth";
import { restoreSession } from "@/api/session";
import { router } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

useAuthStore.subscribe((state, previous) => {
  if (state.version !== previous.version) queryClient.clear();
});

function App() {
  const [status, setStatus] = useState(window.location.pathname === "/login" ? "ready" : "loading");
  useEffect(() => {
    if (status !== "loading") return;
    restoreSession().then(() => setStatus("ready"), () => setStatus("error"));
  }, [status]);

  if (status !== "ready") {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-4 text-sm">
        {status === "loading" ? "正在恢复登录状态…" : <>
          暂时无法恢复登录状态
          <Button onClick={() => setStatus("loading")}>重试</Button>
          <a href="/login">重新登录</a>
        </>}
      </main>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RouterProvider router={router} />
        <Toaster richColors />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App
