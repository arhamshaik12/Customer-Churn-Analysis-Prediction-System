import { createFileRoute } from "@tanstack/react-router";

import { AppFrame } from "@/components/churn/AppFrame";
import { ReportsScreen } from "@/components/churn/screens";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Churn Signal · Business Reports" },
      { name: "description", content: "Generate a current retention brief with churn rates, revenue exposure, customer counts, and prioritized actions." },
      { property: "og:title", content: "Churn Signal · Business Reports" },
      { property: "og:description", content: "Generate a current retention brief grounded in the active customer analysis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportsRoute,
});

function ReportsRoute() {
  return <AppFrame><ReportsScreen /></AppFrame>;
}