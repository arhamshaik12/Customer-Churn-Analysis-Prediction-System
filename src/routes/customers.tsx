import { createFileRoute } from "@tanstack/react-router";

import { AppFrame } from "@/components/churn/AppFrame";
import { CustomersScreen } from "@/components/churn/screens";

export const Route = createFileRoute("/customers")({
  head: () => ({
    meta: [
      { title: "Churn Signal · Customer Insights" },
      { name: "description", content: "Search customer profiles, review churn risk drivers, and prioritize transparent retention actions." },
      { property: "og:title", content: "Churn Signal · Customer Insights" },
      { property: "og:description", content: "Review customer churn risk drivers and prioritized retention actions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CustomersRoute,
});

function CustomersRoute() {
  return <AppFrame><CustomersScreen /></AppFrame>;
}