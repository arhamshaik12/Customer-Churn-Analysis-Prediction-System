import { createFileRoute } from "@tanstack/react-router";

import { AuthScreen } from "@/components/churn/AuthScreen";
import { safeAppDestination } from "@/components/churn/app-paths";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: safeAppDestination(search["redirect"]),
  }),
  head: () => ({
    meta: [
      { title: "Churn Signal · Sign In" },
      { name: "description", content: "Sign in to your private Churn Signal analyst workspace." },
      { property: "og:title", content: "Churn Signal · Sign In" },
      { property: "og:description", content: "Sign in to access your private customer analysis workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthRoute,
});

function AuthRoute() {
  const { redirect } = Route.useSearch();
  return <AuthScreen destination={redirect} />;
}