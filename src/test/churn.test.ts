import { describe, expect, it } from "vitest";

import {
  calculateDashboard,
  createDemoDataset,
  normalizeDataset,
  riskTier,
  type CustomerRecord,
} from "@/lib/churn";
import { trainModelSet } from "@/lib/churn-model";
import { safeAppDestination } from "@/components/churn/app-paths";

const headers = ["customerID", "Contract", "tenure", "MonthlyCharges", "Churn"];

function validRows(count: number): Record<string, string>[] {
  return Array.from({ length: count }, (_, index) => ({
    customerID: `C-${index + 1}`,
    Contract: index % 2 === 0 ? "Month-to-month" : "One year",
    tenure: String(index + 1),
    MonthlyCharges: String(35 + index),
    Churn: index % 2 === 0 ? "Yes" : "No",
  }));
}

describe("customer dataset rules", () => {
  it("limits sign-in return targets to app destinations", () => {
    expect(safeAppDestination("/analyst")).toBe("/analyst");
    expect(safeAppDestination("https://example.com")).toBe("/");
  });

  it("normalizes telecom aliases and numeric charges", () => {
    const result = normalizeDataset(headers, validRows(10));
    const first = result.rows.at(0);

    expect(first?.customer_id).toBe("C-1");
    expect(first?.monthly_charges).toBe(35);
    expect(first?.churn).toBe(true);
    expect(result.rows).toHaveLength(10);
  });

  it("rejects datasets with fewer than ten valid rows", () => {
    expect(() => normalizeDataset(headers, validRows(9))).toThrow(/at least 10 valid rows/);
  });

  it("assigns high and medium risk at the source thresholds", () => {
    expect(riskTier(0.3)).toBe("Medium");
    expect(riskTier(0.7)).toBe("High");
  });

  it("counts month-to-month early tenure and charges above 95 as revenue at risk", () => {
    const rows: CustomerRecord[] = [
      { customer_id: "A", contract: "Month-to-month", tenure: 7, monthly_charges: 50, churn: false },
      { customer_id: "B", contract: "One year", tenure: 10, monthly_charges: 95, churn: false },
      { customer_id: "C", contract: "Two year", tenure: 10, monthly_charges: 96, churn: true },
    ];

    expect(calculateDashboard(rows).revenueAtRisk).toBe(146);
    expect(calculateDashboard(rows).highRisk).toBe(2);
    expect(calculateDashboard(rows).riskDistribution.at(0)?.value).toBe(2);
  });

  it("trains the three source models and scores every active customer", async () => {
    const result = await trainModelSet(createDemoDataset(72));

    expect(result.models.map((model) => model.name)).toEqual([
      "Logistic Regression",
      "Decision Tree",
      "Random Forest",
    ]);
    expect(result.selectedModel).toBe("Random Forest");
    expect(Object.keys(result.customerScores)).toHaveLength(72);
    expect(result.testingRows).toBeGreaterThan(0);
    expect(result.models.find((model) => model.name === "Random Forest")?.recall).toBeGreaterThan(0);
  });

  it("caps browser training at 1,000 rows while scoring the full active file", async () => {
    const result = await trainModelSet(createDemoDataset(1001));

    expect(result.sampledRows).toBe(1000);
    expect(Object.keys(result.customerScores)).toHaveLength(1001);
  }, 12_000);
});