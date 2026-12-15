export type AppMode = "demo" | "live"

export function getAppMode(): AppMode {
  const raw = (process.env.APP_MODE || process.env.NEXT_PUBLIC_APP_MODE || "demo")
    .trim()
    .toLowerCase()
  return raw === "live" ? "live" : "demo"
}

export function isLiveMode(): boolean {
  return getAppMode() === "live"
}

export function isDemoMode(): boolean {
  return getAppMode() === "demo"
}
