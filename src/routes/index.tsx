import { createFileRoute } from "@tanstack/react-router";

import { AppFrame } from "@/components/churn/AppFrame";
import { OverviewScreen } from "@/components/churn/screens";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Churn Signal · Executive Overview" },
      { name: "description", content: "Review customer churn, revenue exposure, risk distribution, and contract-level signals in Churn Signal." },
      { property: "og:title", content: "Churn Signal · Executive Overview" },
      { property: "og:description", content: "Review customer churn, revenue exposure, risk distribution, and contract-level signals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <AppFrame><OverviewScreen /></AppFrame>;
}
