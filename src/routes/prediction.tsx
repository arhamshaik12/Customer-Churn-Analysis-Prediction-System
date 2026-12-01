import { createFileRoute } from "@tanstack/react-router";

import { AppFrame } from "@/components/churn/AppFrame";
import { PredictionScreen } from "@/components/churn/screens";

export const Route = createFileRoute("/prediction")({
  head: () => ({
    meta: [
      { title: "Churn Signal · Prediction Center" },
      { name: "description", content: "Compare Logistic Regression, Decision Tree, and Random Forest evaluations for customer churn." },
      { property: "og:title", content: "Churn Signal · Prediction Center" },
      { property: "og:description", content: "Compare model evaluations and review churn probabilities for customer records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PredictionRoute,
});

function PredictionRoute() {
  return <AppFrame><PredictionScreen /></AppFrame>;
}