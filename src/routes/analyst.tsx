import { createFileRoute } from "@tanstack/react-router";

import { AppFrame } from "@/components/churn/AppFrame";
import { AnalystScreen } from "@/components/churn/screens";

export const Route = createFileRoute("/analyst")({
  head: () => ({
    meta: [
      { title: "Churn Signal · Analyst Workspace" },
      { name: "description", content: "Validate customer data, inspect portfolio quality, and compare churn by contract in the Churn Signal analyst workspace." },
      { property: "og:title", content: "Churn Signal · Analyst Workspace" },
      { property: "og:description", content: "Validate customer data, inspect portfolio quality, and compare churn by contract." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalystRoute,
});

function AnalystRoute() {
  return <AppFrame><AnalystScreen /></AppFrame>;
}