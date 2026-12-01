export const APP_DESTINATIONS = ["/", "/analyst", "/prediction", "/customers", "/reports"] as const;

export type AppDestination = (typeof APP_DESTINATIONS)[number];

export function isAppDestination(value: unknown): value is AppDestination {
  return typeof value === "string" && APP_DESTINATIONS.some((path) => path === value);
}

export function safeAppDestination(value: unknown): AppDestination {
  return isAppDestination(value) ? value : "/";
}