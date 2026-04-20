export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const mod = await import("@/lib/server/ugSimulateFetch");
    const warmup =
      (mod as unknown as { warmupUgHeadless?: unknown }).warmupUgHeadless ??
      (mod as unknown as { default?: { warmupUgHeadless?: unknown } }).default
        ?.warmupUgHeadless;
    if (typeof warmup === "function") {
      void (warmup as () => Promise<void>)().catch(() => {
        /* 预热失败不阻塞启动 */
      });
    }
  }
}
