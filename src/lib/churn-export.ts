import { calculateDashboard, contractSummaries, formatMoney, type CustomerRecord } from "./churn";
import type { TrainingResult } from "./churn-model";

export interface ChurnExportContext {
  datasetName: string;
  rows: CustomerRecord[];
  evaluation: TrainingResult | null;
  isDemo: boolean;
}

export function exportFileStem(datasetName: string): string {
  return datasetName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "customer-churn";
}

export function buildDashboardSnapshot(
  { datasetName, rows, evaluation, isDemo }: ChurnExportContext,
  exportedAt = new Date().toISOString(),
) {
  return {
    schemaVersion: 1,
    dataset: {
      name: datasetName,
      source: isDemo ? "Synthetic sample" : "Uploaded CSV",
      recordCount: rows.length,
    },
    exportedAt,
    metrics: calculateDashboard(rows),
    contractSummaries: contractSummaries(rows),
    modelEvaluation: evaluation,
    customerRecords: rows,
  };
}

export function buildBusinessReport(
  { datasetName, rows, evaluation, isDemo }: ChurnExportContext,
  exportedAt = new Date().toISOString(),
): string {
  const metrics = calculateDashboard(rows);
  const segments = contractSummaries(rows).sort((left, right) => right.churnRate - left.churnRate);
  const highestSegment = segments[0];
  const evaluationLines = evaluation
    ? [
        "MODEL EVALUATION",
        `Selected model: ${evaluation.selectedModel}`,
        `Target: ${evaluation.targetColumn}`,
        `Training/test records: ${evaluation.trainingRows.toLocaleString()} / ${evaluation.testingRows.toLocaleString()}`,
        `Rows evaluated: ${evaluation.sampledRows.toLocaleString()}`,
        ...evaluation.models.map((model) =>
          `${model.name}: accuracy ${model.accuracy.toFixed(3)}, precision ${model.precision.toFixed(3)}, recall ${model.recall.toFixed(3)}, F1 ${model.f1.toFixed(3)}, ROC-AUC ${model.rocAuc?.toFixed(3) ?? "unavailable"}`,
        ),
        "",
      ]
    : ["MODEL EVALUATION", "No model evaluation is available for this active dataset.", ""];

  return [
    "CHURN SIGNAL — RETENTION INTELLIGENCE BRIEF",
    `Dataset: ${datasetName}`,
    `Dataset source: ${isDemo ? "Synthetic sample (not the IBM Telco dataset)" : "Uploaded CSV"}`,
    `Exported at: ${exportedAt}`,
    `Customers analyzed: ${metrics.customers.toLocaleString()}`,
    `Current churn rate: ${metrics.churnRate}%`,
    `Churned customers: ${metrics.churned.toLocaleString()}`,
    `Monthly revenue: ${formatMoney(metrics.monthlyRevenue)}`,
    `Monthly revenue at risk: ${formatMoney(metrics.revenueAtRisk)}`,
    `High-risk accounts: ${metrics.highRisk.toLocaleString()}`,
    `Data completeness: ${metrics.qualityScore}%`,
    highestSegment ? `Highest-churn contract: ${highestSegment.contract} (${highestSegment.churnRate}%, ${highestSegment.rows.toLocaleString()} customers)` : "Highest-churn contract: unavailable",
    "",
    ...evaluationLines,
    "PRIORITIZED ACTIONS",
    "1. Review high-risk month-to-month customers before their next billing cycle.",
    "2. Add an early-tenure onboarding check-in for customers in their first eight months.",
    "3. Review high monthly charges and recommend a right-sized service bundle.",
  ].join("\n");
}