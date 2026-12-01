export type CellValue = string | number | boolean | null;

export interface CustomerRecord {
  customer_id: string;
  contract: string;
  tenure: number;
  monthly_charges: number;
  churn: boolean;
  [field: string]: CellValue;
}

export interface DatasetNormalization {
  rows: CustomerRecord[];
  columns: string[];
  qualityScore: number;
  droppedRows: number;
}

export interface ContractSummary {
  contract: string;
  avgCharge: number;
  churnRate: number;
  rows: number;
}

export interface DashboardMetrics {
  customers: number;
  churned: number;
  churnRate: number;
  revenueAtRisk: number;
  monthlyRevenue: number;
  highRisk: number;
  qualityScore: number;
  trend: { bucket: string; rate: number; rows: number }[];
  riskDistribution: { name: string; value: number; percent: number }[];
  segments: { name: string; rate: number; rows: number }[];
}

const REQUIRED_COLUMNS = ["contract", "tenure", "monthly_charges", "churn"] as const;

const COLUMN_ALIASES: Record<string, string> = {
  customerid: "customer_id",
  customer_id: "customer_id",
  customer_number: "customer_id",
  monthlycharges: "monthly_charges",
  monthly_charge: "monthly_charges",
  monthly_charges: "monthly_charges",
  totalcharges: "total_charges",
  total_charge: "total_charges",
  total_charges: "total_charges",
  contract_type: "contract",
  contract: "contract",
  tenure_months: "tenure",
  tenure: "tenure",
  churn_value: "churn",
  churn_label: "churn",
  churn: "churn",
};

function normalizeColumnName(value: string): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const compact = normalized.replaceAll("_", "");
  return COLUMN_ALIASES[normalized] ?? COLUMN_ALIASES[compact] ?? normalized;
}

function parseNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const text = String(value ?? "").trim();
  if (!text) return null;
  const parsed = Number(text.replace(/[$,]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function parseChurn(value: unknown): boolean | null {
  const text = String(value ?? "").trim().toLowerCase();
  if (["yes", "true", "1"].includes(text)) return true;
  if (["no", "false", "0"].includes(text)) return false;
  return null;
}

function parseCell(column: string, value: unknown): CellValue {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (column === "churn") return parseChurn(text);
  if (["tenure", "monthly_charges", "total_charges"].includes(column)) {
    return parseNumber(text);
  }
  const numeric = parseNumber(text);
  if (numeric !== null && /^-?\d+(\.\d+)?$/.test(text)) return numeric;
  return text;
}

export function normalizeDataset(
  originalHeaders: string[],
  inputRows: Record<string, string | undefined>[],
): DatasetNormalization {
  const columns = originalHeaders.map(normalizeColumnName);
  const duplicates = columns.filter((column, index) => columns.indexOf(column) !== index);
  if (duplicates.length > 0) {
    throw new Error(`Duplicate columns after normalization: ${[...new Set(duplicates)].join(", ")}`);
  }

  const missing = REQUIRED_COLUMNS.filter((column) => !columns.includes(column));
  if (missing.length > 0) {
    throw new Error(`Missing required columns: ${missing.join(", ")}`);
  }

  const hasCustomerId = columns.includes("customer_id");
  const normalizedRows: CustomerRecord[] = [];
  let droppedRows = 0;

  inputRows.forEach((sourceRow, rowIndex) => {
    const row: Record<string, CellValue> = {};
    columns.forEach((column, columnIndex) => {
      const originalHeader = originalHeaders[columnIndex];
      if (originalHeader === undefined) return;
      row[column] = parseCell(column, sourceRow[originalHeader]);
    });

    const contract = row["contract"];
    const tenure = row["tenure"];
    const monthlyCharges = row["monthly_charges"];
    const churn = row["churn"];
    if (
      typeof contract !== "string" ||
      contract.length === 0 ||
      typeof tenure !== "number" ||
      typeof monthlyCharges !== "number" ||
      typeof churn !== "boolean"
    ) {
      droppedRows += 1;
      return;
    }

    const existingId = row["customer_id"];
    const customerId =
      hasCustomerId && typeof existingId === "string" && existingId.length > 0
        ? existingId
        : `ROW-${String(rowIndex + 1).padStart(5, "0")}`;

    normalizedRows.push({
      ...row,
      customer_id: customerId,
      contract,
      tenure,
      monthly_charges: monthlyCharges,
      churn,
    });
  });

  if (normalizedRows.length < 10) {
    throw new Error("The dataset needs at least 10 valid rows after required fields are checked.");
  }

  const totalCells = normalizedRows.length * Math.max(columns.length, 1);
  const filledCells = normalizedRows.reduce(
    (total, row) => total + Object.values(row).filter((value) => value !== null).length,
    0,
  );

  return {
    rows: normalizedRows,
    columns: hasCustomerId ? columns : ["customer_id", ...columns],
    qualityScore: Math.round((filledCells / totalCells) * 1000) / 10,
    droppedRows,
  };
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function createDemoDataset(count = 7043): CustomerRecord[] {
  const random = seededRandom(42);
  return Array.from({ length: count }, (_, index) => {
    const contractRoll = random();
    const contract =
      contractRoll < 0.55
        ? "Month-to-month"
        : contractRoll < 0.76
          ? "One year"
          : "Two year";
    const tenure = Math.floor(random() * 72) + 1;
    const normalish = (random() + random() + random()) / 3;
    const monthlyCharges = Math.round((18 + normalish * 107) * 100) / 100;
    const churnProbability = Math.min(
      0.85,
      0.08 + (contract === "Month-to-month" ? 0.22 : 0) + (tenure < 8 ? 0.18 : 0) + (monthlyCharges > 85 ? 0.08 : 0),
    );

    return {
      customer_id: `CS-${String(index + 1).padStart(6, "0")}`,
      contract,
      tenure,
      monthly_charges: monthlyCharges,
      churn: random() < churnProbability,
    };
  });
}

export function riskProbability(row: CustomerRecord): number {
  const estimate =
    0.08 +
    (row.contract === "Month-to-month" ? 0.34 : 0) +
    (row.tenure < 8 ? 0.25 : 0) +
    (row.monthly_charges > 75 ? 0.16 : 0);
  return Math.min(0.97, Math.max(0.02, estimate));
}

export function riskTier(probability: number): "High" | "Medium" | "Low" {
  if (probability >= 0.7) return "High";
  if (probability >= 0.3) return "Medium";
  return "Low";
}

export function customerRisk(
  row: CustomerRecord,
  trainedScores?: Record<string, number>,
): { probability: number; tier: "High" | "Medium" | "Low"; isEstimated: boolean } {
  const trained = trainedScores?.[row.customer_id];
  const probability = typeof trained === "number" ? trained : riskProbability(row);
  return {
    probability,
    tier: riskTier(probability),
    isEstimated: typeof trained !== "number",
  };
}

export function contractSummaries(rows: CustomerRecord[]): ContractSummary[] {
  const groups = new Map<string, CustomerRecord[]>();
  rows.forEach((row) => {
    const group = groups.get(row.contract) ?? [];
    group.push(row);
    groups.set(row.contract, group);
  });

  return [...groups.entries()]
    .map(([contract, group]) => ({
      contract,
      avgCharge:
        group.length > 0
          ? Math.round((group.reduce((sum, row) => sum + row.monthly_charges, 0) / group.length) * 100) / 100
          : 0,
      churnRate:
        group.length > 0
          ? Math.round((group.filter((row) => row.churn).length / group.length) * 1000) / 10
          : 0,
      rows: group.length,
    }))
    .sort((left, right) => left.contract.localeCompare(right.contract));
}

function tenureBucket(tenure: number): string {
  if (tenure < 7) return "0–6 mo";
  if (tenure < 13) return "7–12 mo";
  if (tenure < 25) return "13–24 mo";
  if (tenure < 49) return "25–48 mo";
  return "49+ mo";
}

export function calculateDashboard(rows: CustomerRecord[]): DashboardMetrics {
  const customers = rows.length;
  const churned = rows.filter((row) => row.churn).length;
  const riskCounts = { High: 0, Medium: 0, Low: 0 };
  const buckets = new Map<string, CustomerRecord[]>();
  const labels = ["0–6 mo", "7–12 mo", "13–24 mo", "25–48 mo", "49+ mo"];
  let revenueAtRisk = 0;
  let filledCells = 0;
  let totalCells = 0;

  rows.forEach((row) => {
    const bucket = tenureBucket(row.tenure);
    const bucketRows = buckets.get(bucket) ?? [];
    bucketRows.push(row);
    buckets.set(bucket, bucketRows);

    const meetsHighRiskRule =
      (row.contract === "Month-to-month" && row.tenure < 8) ||
      row.monthly_charges > 95;
    if (meetsHighRiskRule) {
      riskCounts.High += 1;
      revenueAtRisk += row.monthly_charges;
    } else if (row.tenure < 24) {
      riskCounts.Medium += 1;
    } else {
      riskCounts.Low += 1;
    }

    const values = Object.values(row);
    totalCells += values.length;
    filledCells += values.filter((value) => value !== null && value !== "").length;
  });

  const distribution = [
    { name: "High risk", value: riskCounts.High },
    { name: "Medium risk", value: riskCounts.Medium },
    { name: "Low risk", value: riskCounts.Low },
  ];
  const denominator = Math.max(customers, 1);

  return {
    customers,
    churned,
    churnRate: customers > 0 ? Math.round((churned / customers) * 1000) / 10 : 0,
    revenueAtRisk: Math.round(revenueAtRisk),
    monthlyRevenue: Math.round(rows.reduce((sum, row) => sum + row.monthly_charges, 0)),
    highRisk: riskCounts.High,
    qualityScore: totalCells > 0 ? Math.round((filledCells / totalCells) * 1000) / 10 : 0,
    trend: labels.map((bucket) => {
      const group = buckets.get(bucket) ?? [];
      const groupChurned = group.filter((row) => row.churn).length;
      return {
        bucket,
        rate: group.length > 0 ? Math.round((groupChurned / group.length) * 1000) / 10 : 0,
        rows: group.length,
      };
    }),
    riskDistribution: distribution.map((item) => ({
      ...item,
      percent: Math.round((item.value / denominator) * 1000) / 10,
    })),
    segments: contractSummaries(rows).map((segment) => ({
      name: segment.contract,
      rate: segment.churnRate,
      rows: segment.rows,
    })),
  };
}

export function retentionRecommendations(row: CustomerRecord): string[] {
  const recommendations: string[] = [];
  if (row.contract === "Month-to-month") {
    recommendations.push("Offer a plan migration incentive before the next billing cycle.");
  }
  if (row.tenure < 8) {
    recommendations.push("Add a proactive 90-day onboarding check-in.");
  }
  if (row.monthly_charges > 75) {
    recommendations.push("Review the bill and recommend a right-sized service bundle.");
  }
  if (recommendations.length === 0) {
    recommendations.push("Keep the account engaged with a loyalty touchpoint and service review.");
  }
  return recommendations;
}

export function customerDrivers(row: CustomerRecord): { label: string; impact: string }[] {
  const drivers: { label: string; impact: string }[] = [];
  if (row.contract === "Month-to-month") {
    drivers.push({ label: "Month-to-month contract", impact: "increases risk" });
  }
  if (row.tenure < 8) drivers.push({ label: "Early tenure", impact: "increases risk" });
  if (row.monthly_charges > 75) {
    drivers.push({ label: "Higher monthly charge", impact: "increases risk" });
  }
  if (drivers.length === 0) {
    drivers.push({ label: "Long tenure and committed plan", impact: "reduces risk" });
  }
  return drivers.slice(0, 3);
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}