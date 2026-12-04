import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  BarChart3,
  BrainCircuit,
  Check,
  ChevronDown,
  CircleHelp,
  Database,
  FileText,
  Filter,
  Gauge,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLocation, useNavigate } from "@tanstack/react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { safeAppDestination } from "./app-paths";
import {
  calculateDashboard,
  contractSummaries,
  customerDrivers,
  customerRisk,
  formatMoney,
  retentionRecommendations,
  riskTier,
  type CellValue,
  type CustomerRecord,
} from "@/lib/churn";
import { useChurnData } from "./ChurnProvider";

const DEFAULT_QUERY =
  "SELECT contract, AVG(monthly_charges) AS avg_charge, AVG(churn) AS churn_rate FROM active_customers GROUP BY contract";

const CUSTOMER_PROFILE_LABELS: Record<string, string> = {
  total_charges: "Total charges",
  gender: "Gender",
  seniorcitizen: "Senior citizen",
  partner: "Partner",
  dependents: "Dependents",
  phoneservice: "Phone service",
  multiplelines: "Multiple lines",
  internetservice: "Internet service",
  onlinesecurity: "Online security",
  onlinebackup: "Online backup",
  deviceprotection: "Device protection",
  techsupport: "Tech support",
  streamingtv: "Streaming TV",
  streamingmovies: "Streaming movies",
  paperlessbilling: "Paperless billing",
  paymentmethod: "Payment method",
};

function customerProfileFieldLabel(field: string): string {
  return CUSTOMER_PROFILE_LABELS[field] ?? field.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function customerProfileFieldValue(field: string, value: CellValue): string {
  if (value === null || value === "") return "Not available";
  if (field === "total_charges" && typeof value === "number") return formatMoney(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function PageHeader({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="page-header">
      <div>
        <div className="page-eyebrow">CHURN SIGNAL / PORTFOLIO INTELLIGENCE</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </div>
  );
}

function MetricTile({
  label,
  value,
  note,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  icon: typeof Users;
  tone: "blue" | "risk" | "gold" | "green";
}) {
  return (
    <section className="metric-tile">
      <div className="metric-topline">
        <span>{label}</span>
        <span className={`metric-icon tone-${tone}`}><Icon size={16} strokeWidth={1.9} /></span>
      </div>
      <strong className="metric-value">{value}</strong>
      <span className="metric-note">{note}</span>
    </section>
  );
}

function UploadDatasetControl() {
  const { replaceDataset, user, authLoading } = useChurnData();
  const location = useLocation();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const result = await replaceDataset(file);
      const dropped = result.droppedRows > 0 ? ` · ${result.droppedRows} incomplete rows skipped` : "";
      setMessage(`${result.rowCount.toLocaleString()} rows saved to your workspace${dropped}`);
      setHasError(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The CSV could not be loaded.");
      setHasError(true);
    } finally {
      input.value = "";
    }
  }

  function chooseFile() {
    if (!user) {
      void navigate({ to: "/auth", search: { redirect: safeAppDestination(location.pathname) } });
      return;
    }
    inputRef.current?.click();
  }

  return (
    <div className="upload-control">
      <Button className="primary-action" disabled={authLoading} onClick={chooseFile}>
        <Upload size={15} /> {user ? "Upload CSV" : "Sign in to upload"}
      </Button>
      <input
        ref={inputRef}
        aria-label="Choose a CSV customer dataset"
        accept=".csv,text/csv"
        className="visually-hidden"
        onChange={handleFileChange}
        type="file"
      />
      {message && <span aria-live="polite" className={`upload-message ${hasError ? "is-error" : ""}`}>{message}</span>}
    </div>
  );
}

function DatasetBand() {
  const { rows, columns, datasetName, isDemo, qualityScore } = useChurnData();
  return (
    <section className="dataset-band">
      <div className="dataset-band-icon"><Database size={18} /></div>
      <div className="dataset-band-copy">
        <strong>{datasetName}</strong>
        <span>{rows.length.toLocaleString()} records <i /> {columns.length} columns <i /> {isDemo ? "Synthetic sample" : "Uploaded dataset"}</span>
      </div>
      <div className="dataset-band-quality">
        <ShieldCheck size={15} />
        <span>{qualityScore.toFixed(1)}% complete</span>
      </div>
    </section>
  );
}

function ChartHeading({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return (
    <div className="chart-heading">
      <div><h2>{title}</h2><span>{detail}</span></div>
      {action}
    </div>
  );
}

function DownloadFile({ name, content, type }: { name: string; content: string; type: string }) {
  const download = () => {
    const file = new Blob([content], { type });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  };
  return download;
}

export function OverviewScreen() {
  const { rows, datasetName, evaluation } = useChurnData();
  const metrics = useMemo(() => calculateDashboard(rows), [rows]);
  const exportSnapshot = () => {
    const snapshot = JSON.stringify({ dataset: datasetName, exportedAt: new Date().toISOString(), metrics }, null, 2);
    DownloadFile({
      name: `${datasetName.toLowerCase().replace(/\s+/g, "-")}-snapshot.json`,
      content: snapshot,
      type: "application/json",
    })();
  };
  const riskColors = ["var(--risk-high)", "var(--risk-medium)", "var(--risk-low)"];

  return (
    <>
      <PageHeader
        title="Know the signal before it becomes churn."
        description="A clear read on customer health, revenue exposure, and the levers that move retention."
        action={<div className="page-actions"><UploadDatasetControl /><Button className="primary-action" onClick={exportSnapshot}><ArrowDownToLine size={15} /> Export snapshot</Button></div>}
      />
      <div className="content-pad">
        <DatasetBand />
        <div className="metrics-grid">
          <MetricTile label="Churn rate" value={`${metrics.churnRate}%`} note={`${metrics.churned.toLocaleString()} labeled churned`} icon={TrendingDown} tone="risk" />
          <MetricTile label="Monthly revenue at risk" value={formatMoney(metrics.revenueAtRisk)} note="Calculated from active records" icon={AlertTriangle} tone="gold" />
          <MetricTile label="Active customers" value={metrics.customers.toLocaleString()} note="Current portfolio size" icon={Users} tone="blue" />
          <MetricTile label="High-risk accounts" value={metrics.highRisk.toLocaleString()} note={evaluation ? "Random Forest scores" : "Rule-based estimate"} icon={Gauge} tone="green" />
        </div>

        <div className="overview-charts">
          <section className="surface-card chart-panel trend-panel">
            <ChartHeading title="Churn by tenure" detail="Observed churn rate in each customer tenure band" />
            <div className="chart-body chart-body-tall">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.trend} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <defs>
                    <linearGradient id="churnArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--signal-blue)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--signal-blue)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis dataKey="bucket" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(value: number) => `${value}%`} />
                  <Tooltip contentStyle={{ backgroundColor: "var(--popover)", borderColor: "var(--border)", borderRadius: 6 }} />
                  <Area type="monotone" dataKey="rate" name="Churn rate" stroke="var(--signal-blue)" strokeWidth={2.5} fill="url(#churnArea)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="surface-card chart-panel risk-panel">
            <ChartHeading title="Risk distribution" detail="Current portfolio by estimated risk" />
            <div className="risk-chart-layout">
              <div className="risk-donut-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={metrics.riskDistribution} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="90%" strokeWidth={0}>
                      {metrics.riskDistribution.map((item, index) => (
                        <Cell key={item.name} fill={riskColors[index] ?? "var(--signal-blue)"} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: "var(--popover)", borderColor: "var(--border)", borderRadius: 6 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-total"><strong>{metrics.customers.toLocaleString()}</strong><span>customers</span></div>
              </div>
              <div className="risk-legend">
                {metrics.riskDistribution.map((item, index) => (
                  <div className="risk-legend-row" key={item.name}>
                    <i className={`risk-dot risk-dot-${index}`} />
                    <span>{item.name}</span>
                    <strong>{item.percent}%</strong>
                  </div>
                ))}
                <span className="risk-estimate-note">{evaluation ? "Random Forest" : "Rule-based estimate"}</span>
              </div>
            </div>
          </section>
        </div>

        <div className="overview-bottom">
          <section className="surface-card chart-panel segment-panel">
            <ChartHeading title="Churn by contract" detail="Observed rate across contract types" />
            <div className="chart-body chart-body-short">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.segments} layout="vertical" margin={{ top: 2, right: 20, bottom: 0, left: 10 }}>
                  <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(value: number) => `${value}%`} />
                  <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fill: "var(--foreground)", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "var(--popover)", borderColor: "var(--border)", borderRadius: 6 }} />
                  <Bar dataKey="rate" name="Churn rate" fill="var(--signal-violet)" radius={[0, 4, 4, 0]} barSize={17} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="surface-card insights-panel">
            <ChartHeading title="Signal highlights" detail="From the active analysis" />
            {metrics.segments.length > 0 && (
              <div className="insight-row">
                <span className="insight-index">01</span>
                <div><strong>{metrics.segments[0]?.name} contracts show {metrics.segments[0]?.rate}% churn.</strong><p>{metrics.segments[0]?.rows.toLocaleString()} customer records in this segment.</p></div>
                <ArrowUpRight size={15} />
              </div>
            )}
            <div className="insight-row">
              <span className="insight-index index-gold">02</span>
              <div><strong>{metrics.highRisk.toLocaleString()} accounts meet high-risk rules.</strong><p>Early tenure and month-to-month plans are key watch points.</p></div>
              <ArrowUpRight size={15} />
            </div>
            <div className="insight-row">
              <span className="insight-index index-green">03</span>
              <div><strong>{formatMoney(metrics.monthlyRevenue)} in monthly revenue observed.</strong><p>Revenue exposure updates with the active customer file.</p></div>
              <ArrowUpRight size={15} />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

export function AnalystScreen() {
  const { rows, columns, qualityScore, datasetName } = useChurnData();
  const [sql, setSql] = useState(DEFAULT_QUERY);
  const [queryState, setQueryState] = useState<"ready" | "complete" | "error">("ready");
  const [search, setSearch] = useState("");
  const [queryMessage, setQueryMessage] = useState("");
  const summaries = useMemo(() => contractSummaries(rows), [rows]);
  const visibleRows = useMemo(
    () => rows.filter((row) => row.customer_id.toLowerCase().includes(search.toLowerCase())).slice(0, 16),
    [rows, search],
  );

  function runQuery() {
    const normalized = sql.trim().toLowerCase().replace(/\s+/g, " ").replace(/;$/, "");
    const supported = DEFAULT_QUERY.toLowerCase();
    if (normalized !== supported) {
      setQueryMessage("Only the displayed contract aggregation is available in this workspace.");
      setQueryState("error");
      return;
    }
    setQueryMessage("The aggregation reflects the active customer file.");
    setQueryState("complete");
  }

  return (
    <>
      <PageHeader
        title="Explore the customer file."
        description="Inspect data quality, compare customer segments, and review the active portfolio."
        action={<UploadDatasetControl />}
      />
      <div className="content-pad">
        <div className="analyst-grid">
          <section className="surface-card quality-panel">
            <ChartHeading title="Dataset health" detail={datasetName} />
            <div className="quality-score-line"><strong>{qualityScore.toFixed(1)}</strong><span>/ 100 completeness</span></div>
            <div className="quality-meter"><span style={{ width: `${qualityScore}%` }} /></div>
            <div className="quality-stat"><span>Rows analyzed</span><strong>{rows.length.toLocaleString()}</strong><Check size={15} /></div>
            <div className="quality-stat"><span>Required fields</span><strong>{columns.filter((column) => ["contract", "tenure", "monthly_charges", "churn"].includes(column)).length} / 4</strong><Check size={15} /></div>
            <div className="quality-stat"><span>Customer columns</span><strong>{columns.length}</strong><Database size={15} /></div>
            <div className="quality-stat"><span>Churn rate</span><strong>{calculateDashboard(rows).churnRate}%</strong><TrendingDown size={15} /></div>
          </section>

          <section className="surface-card query-panel">
            <ChartHeading
              title="SQL-style analysis"
              detail="Runs the supported contract aggregation against this file"
              action={<Button className="primary-action compact-action" onClick={runQuery}><BarChart3 size={14} /> Run query</Button>}
            />
            <label className="query-label" htmlFor="sql-query">ANALYSIS QUERY</label>
            <textarea id="sql-query" className="query-editor" value={sql} onChange={(event) => setSql(event.currentTarget.value)} spellCheck={false} />
            <div className={`query-result-line ${queryState === "error" ? "is-error" : ""}`} aria-live="polite">
              <span><i />{queryState === "complete" ? `${summaries.length} groups returned` : queryState === "error" ? queryMessage : "Ready to run"}</span>
              {queryState === "complete" && <strong>{rows.length.toLocaleString()} active rows</strong>}
            </div>
          </section>
        </div>

        <section className="surface-card table-panel">
          <ChartHeading
            title="Active dataset summary"
            detail={`${rows.length.toLocaleString()} records · contract segmentation`}
            action={<div className="table-search"><Search size={15} /><Input aria-label="Search customer IDs" onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Search customer ID" value={search} /></div>}
          />
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Contract</th><th>Average charge</th><th>Churn rate</th><th>Rows</th></tr></thead>
              <tbody>
                {summaries.map((summary) => (
                  <tr key={summary.contract}><td>{summary.contract}</td><td>{formatMoney(summary.avgCharge)}</td><td><span className="table-rate">{summary.churnRate}%</span></td><td>{summary.rows.toLocaleString()}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="surface-card table-panel preview-panel">
          <ChartHeading title="Customer data preview" detail={`Showing ${visibleRows.length} matching records`} />
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Customer ID</th><th>Contract</th><th>Tenure</th><th>Monthly charges</th><th>Churn</th><th>Risk</th></tr></thead>
              <tbody>
                {visibleRows.map((row) => {
                  const risk = customerRisk(row);
                  return (
                    <tr key={row.customer_id}>
                      <td className="mono-cell">{row.customer_id}</td><td>{row.contract}</td><td>{row.tenure} mo</td><td>{formatMoney(row.monthly_charges)}</td><td>{row.churn ? "Yes" : "No"}</td>
                      <td><Badge className={`risk-badge risk-${risk.tier.toLowerCase()}`} variant="outline">{risk.tier}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}

function ModelCard({
  model,
  selected,
}: {
  model: NonNullable<ReturnType<typeof useChurnData>["evaluation"]>["models"][number];
  selected: boolean;
}) {
  const metrics = [
    { label: "Accuracy", value: model.accuracy },
    { label: "Precision", value: model.precision },
    { label: "Recall", value: model.recall },
    { label: "F1 score", value: model.f1 },
  ];

  return (
    <section className={`surface-card model-card ${selected ? "is-selected" : ""}`}>
      {selected && <Badge className="selected-badge">SELECTED MODEL</Badge>}
      <div className="model-card-title"><span className="model-icon"><BrainCircuit size={17} /></span><div><strong>{model.name}</strong><span>Held-out test evaluation</span></div></div>
      <div className="auc-line"><span>ROC-AUC</span><strong>{model.rocAuc === null ? "Unavailable" : model.rocAuc.toFixed(3)}</strong></div>
      <div className="model-metrics">
        {metrics.map((metric) => (
          <div className="model-metric-row" key={metric.label}>
            <span>{metric.label}</span><div><i style={{ width: `${Math.min(100, metric.value * 100)}%` }} /></div><strong>{metric.value.toFixed(3)}</strong>
          </div>
        ))}
      </div>
      <div className="confusion-line"><span>Confusion matrix</span><strong>{model.confusionMatrix[0][0]} / {model.confusionMatrix[0][1]} · {model.confusionMatrix[1][0]} / {model.confusionMatrix[1][1]}</strong></div>
    </section>
  );
}

export function PredictionScreen() {
  const { rows, evaluation, trainingStage, trainingProgress, trainModels } = useChurnData();
  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);

  async function startTraining() {
    setMessage("");
    setHasError(false);
    try {
      await trainModels();
      setMessage("Evaluation completed on the active dataset.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Models could not be trained on this file.");
      setHasError(true);
    }
  }

  return (
    <>
      <PageHeader
        title="Turn patterns into next actions."
        description="Compare real model evaluations and focus retention work on the accounts most likely to leave."
        action={<Button className="primary-action" disabled={trainingStage !== null} onClick={startTraining}><BrainCircuit size={15} />{trainingStage ? "Training…" : evaluation ? "Retrain models" : "Train models"}</Button>}
      />
      <div className="content-pad">
        {trainingStage && (
          <section className="surface-card training-panel" aria-live="polite">
            <div className="training-copy"><strong>{trainingStage}</strong><span>Evaluating the active customer file</span></div>
            <strong className="training-progress-value">{trainingProgress}%</strong>
            <div className="training-progress-track"><i style={{ width: `${trainingProgress}%` }} /></div>
          </section>
        )}
        {message && <div className={`status-banner ${hasError ? "is-error" : "is-success"}`} role={hasError ? "alert" : "status"}>{hasError ? <AlertTriangle size={16} /> : <Check size={16} />}{message}</div>}
        {evaluation ? (
          <>
            <section className="model-summary-band">
              <div className="summary-icon"><Sparkles size={18} /></div>
              <div><strong>Evaluation complete on active dataset</strong><span>Target: {evaluation.targetColumn} · {evaluation.trainingRows.toLocaleString()} train / {evaluation.testingRows.toLocaleString()} test records</span></div>
              <div className="summary-badge"><ShieldCheck size={15} /> Hold-out evaluation</div>
            </section>
            <div className="model-grid">
              {evaluation.models.map((model) => <ModelCard key={model.name} model={model} selected={model.name === evaluation.selectedModel} />)}
            </div>
            <p className="model-footnote">{evaluation.sampledRows < rows.length ? `Metrics use a stratified sample of ${evaluation.sampledRows.toLocaleString()} from ${rows.length.toLocaleString()} rows for browser-based evaluation.` : "Metrics use a stratified 70/30 split of the active dataset."}</p>
            {evaluation.sampledRows < 100 && <p className="model-caution"><AlertTriangle size={14} /> Small test set: scores are for functional review, not reliable model-performance estimates.</p>}
          </>
        ) : (
          <section className="empty-model-state">
            <div className="empty-model-icon"><BrainCircuit size={24} /></div>
            <h2>Train models on the active dataset</h2>
            <p>Evaluation values come from held-out predictions. Datasets need both churn outcomes.</p>
            <Button className="primary-action" disabled={trainingStage !== null || rows.length < 10} onClick={startTraining}><BrainCircuit size={15} /> Train models</Button>
          </section>
        )}
      </div>
    </>
  );
}

export function CustomersScreen() {
  const { rows, evaluation } = useChurnData();
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("All risk levels");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const scoredRows = useMemo(
    () => rows.map((row) => ({ row, risk: customerRisk(row, evaluation?.customerScores) })),
    [rows, evaluation],
  );
  const filteredRows = useMemo(
    () => scoredRows
      .filter(({ row, risk }) => `${row.customer_id} ${row.contract}`.toLowerCase().includes(search.toLowerCase()) && (riskFilter === "All risk levels" || `${risk.tier} risk` === riskFilter))
      .sort((left, right) => right.risk.probability - left.risk.probability)
      .slice(0, 100),
    [scoredRows, search, riskFilter],
  );
  const selected = rows.find((row) => row.customer_id === selectedId);
  const selectedRisk = selected ? customerRisk(selected, evaluation?.customerScores) : null;

  return (
    <>
      <PageHeader
        title="See the person behind the score."
        description="Search individual accounts, understand their drivers, and make retention personal."
        action={<div className="customer-search"><Search size={16} /><Input aria-label="Search customer ID or contract" onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Search customer ID or contract" value={search} /></div>}
      />
      <div className="content-pad">
        <div className="customer-toolbar">
          <span><strong>{filteredRows.length}</strong> priority profiles</span>
          <label className="risk-filter-label"><Filter size={14} /><select aria-label="Filter by risk level" onChange={(event) => setRiskFilter(event.currentTarget.value)} value={riskFilter}>
            <option>All risk levels</option><option>High risk</option><option>Medium risk</option><option>Low risk</option>
          </select><ChevronDown size={13} /></label>
        </div>

        {selected && selectedRisk && (
          <section className="surface-card profile-panel">
            <div className="profile-topline">
              <div className="profile-identity"><span className="profile-avatar">{selected.customer_id.slice(0, 2)}</span><div><span className="profile-kicker">CUSTOMER PROFILE</span><h2>{selected.customer_id}</h2><span>{selected.contract} · {selected.tenure} months tenure</span></div></div>
              <div className={`profile-probability tier-${selectedRisk.tier.toLowerCase()}`}><strong>{Math.round(selectedRisk.probability * 100)}%</strong><span>{selectedRisk.tier} risk</span></div>
              <Button aria-label="Close customer profile" className="icon-button profile-close" onClick={() => setSelectedId(null)} size="icon" variant="ghost"><X size={16} /></Button>
            </div>
            <div aria-label="Customer details" className="profile-facts">
              <div><span>Monthly charges</span><strong>{formatMoney(selected.monthly_charges)}</strong></div>
              <div><span>Churn status</span><strong>{selected.churn ? "Yes" : "No"}</strong></div>
              <div><span>Prediction source</span><strong>{selectedRisk.isEstimated ? "Rule-based estimate" : "Random Forest"}</strong></div>
              {Object.entries(selected)
                .filter(([field]) => !["customer_id", "contract", "tenure", "monthly_charges", "churn"].includes(field))
                .map(([field, value]) => (
                  <div key={field}>
                    <span>{customerProfileFieldLabel(field)}</span>
                    <strong>{customerProfileFieldValue(field, value)}</strong>
                  </div>
                ))}
            </div>
            <div className="profile-detail-grid">
              <div><h3>Prediction drivers</h3>{customerDrivers(selected).map((driver) => <div className="driver-row" key={driver.label}><i /> <strong>{driver.label}</strong><span>{driver.impact}</span></div>)}</div>
              <div><h3>Retention recommendations</h3>{retentionRecommendations(selected).map((recommendation, index) => <div className="recommendation-row" key={recommendation}><span>0{index + 1}</span><p>{recommendation}</p></div>)}</div>
            </div>
          </section>
        )}

        <section className="surface-card customer-table-panel">
          <div className="table-scroll">
            <table className="data-table customer-table">
              <thead><tr><th>Customer ID</th><th>Contract</th><th>Tenure</th><th>Monthly charge</th><th>Churn label</th><th>Model risk</th><th><span className="visually-hidden">Profile</span></th></tr></thead>
              <tbody>
                {filteredRows.map(({ row, risk }) => (
                  <tr key={row.customer_id} onClick={() => setSelectedId(row.customer_id)}>
                    <td className="customer-id-cell"><span className="customer-table-avatar">{row.customer_id.slice(0, 2)}</span>{row.customer_id}</td>
                    <td>{row.contract}</td><td>{row.tenure} mo</td><td>{formatMoney(row.monthly_charges)}</td><td>{row.churn ? "Churned" : "Active"}</td>
                    <td><span className={`score-label tier-${risk.tier.toLowerCase()}`}>{risk.tier}</span></td>
                    <td><Button aria-label={`Open ${row.customer_id} profile`} className="icon-button" onClick={() => setSelectedId(row.customer_id)} size="icon" title="Open customer profile" variant="ghost"><ArrowUpRight size={16} /></Button></td>
                  </tr>
                ))}
                {filteredRows.length === 0 && <tr><td className="empty-table" colSpan={7}>No customers match this search.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <div className="customer-data-note"><CircleHelp size={14} />{evaluation ? "Customer probabilities come from the selected Random Forest model." : "Customer risk is a transparent rule-based estimate until models are trained."}</div>
      </div>
    </>
  );
}

function makeReportText(datasetName: string, rows: CustomerRecord[]) {
  const metrics = calculateDashboard(rows);
  const segments = contractSummaries(rows).sort((left, right) => right.churnRate - left.churnRate);
  const highestSegment = segments[0];
  return [
    "CHURN SIGNAL — RETENTION INTELLIGENCE BRIEF",
    `Dataset: ${datasetName}`,
    `Customers analyzed: ${metrics.customers.toLocaleString()}`,
    `Current churn rate: ${metrics.churnRate}%`,
    `Churned customers: ${metrics.churned.toLocaleString()}`,
    `Monthly revenue at risk: ${formatMoney(metrics.revenueAtRisk)}`,
    `High-risk accounts: ${metrics.highRisk.toLocaleString()}`,
    highestSegment ? `Highest-churn contract: ${highestSegment.contract} (${highestSegment.churnRate}%)` : "",
    "",
    "PRIORITIZED ACTIONS",
    "1. Review high-risk month-to-month customers before their next billing cycle.",
    "2. Add an early-tenure onboarding check-in for customers in their first eight months.",
    "3. Review high monthly charges and recommend a right-sized service bundle.",
  ].filter(Boolean).join("\n");
}

export function ReportsScreen() {
  const { rows, datasetName } = useChurnData();
  const [downloadFeedback, setDownloadFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const metrics = useMemo(() => calculateDashboard(rows), [rows]);
  const segments = useMemo(() => contractSummaries(rows).sort((left, right) => right.churnRate - left.churnRate), [rows]);
  const report = makeReportText(datasetName, rows);
  const downloadReport = () => {
    let url: string | null = null;
    try {
      const file = new Blob([report], { type: "text/plain" });
      url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "churn-signal-report.txt";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => {
        if (url) URL.revokeObjectURL(url);
      }, 30_000);
      setDownloadFeedback({ message: "Report download started.", error: false });
    } catch {
      if (url) URL.revokeObjectURL(url);
      setDownloadFeedback({ message: "The report could not be downloaded. Please try again.", error: true });
    }
  };
  const downloadSnapshot = DownloadFile({
    name: `${datasetName.toLowerCase().replace(/\s+/g, "-")}-snapshot.json`,
    content: JSON.stringify({ dataset: datasetName, metrics, rows }, null, 2),
    type: "application/json",
  });

  return (
    <>
      <PageHeader
        title="Make the case for action."
        description="A plain-language retention brief grounded in the active customer analysis."
        action={<div className="page-actions"><Button className="primary-action" onClick={downloadReport}><ArrowDownToLine size={15} /> Download report</Button>{downloadFeedback && <span aria-live="polite" className={`upload-message ${downloadFeedback.error ? "is-error" : ""}`} role={downloadFeedback.error ? "alert" : "status"}>{downloadFeedback.message}</span>}</div>}
      />
      <div className="content-pad report-layout">
        <article className="surface-card report-main">
          <div className="report-heading">
            <div><span className="report-kicker">RETENTION INTELLIGENCE BRIEF · ACTIVE DATASET</span><h2>Churn is concentrated — and addressable.</h2><p>This brief updates from the currently active customer file.</p></div>
            <span className="report-stamp">CS</span>
          </div>
          <div className="report-kpis">
            <div><strong>{metrics.churnRate}%</strong><span>current churn rate</span></div>
            <div><strong>{formatMoney(metrics.revenueAtRisk)}</strong><span>monthly revenue at risk</span></div>
            <div><strong>{metrics.highRisk.toLocaleString()}</strong><span>high-risk accounts</span></div>
          </div>
          <section className="report-section">
            <h3>What we found</h3>
            <div className="finding-row"><span>01</span><div><strong>{metrics.churned.toLocaleString()} customers are labeled churned.</strong><p>The observed churn rate is {metrics.churnRate}% across {metrics.customers.toLocaleString()} records.</p></div></div>
            <div className="finding-row"><span>02</span><div><strong>{segments[0]?.contract ?? "Contract type"} has the highest observed churn.</strong><p>{segments[0]?.churnRate ?? 0}% churn across {segments[0]?.rows.toLocaleString() ?? "0"} customers.</p></div></div>
            <div className="finding-row"><span>03</span><div><strong>{metrics.highRisk.toLocaleString()} accounts meet current high-risk rules.</strong><p>Use customer profiles to review risk signals and recommended retention actions.</p></div></div>
          </section>
          <section className="report-section action-section">
            <h3>Prioritized actions</h3>
            {[
              "Review high-risk month-to-month customers before their next billing cycle.",
              "Add early-tenure onboarding check-ins for customers in their first eight months.",
              "Review high monthly charges and recommend a right-sized service bundle.",
            ].map((action, index) => <div className="action-row" key={action}><span>0{index + 1}</span><p>{action}</p><Badge variant="outline">Priority</Badge></div>)}
          </section>
        </article>
        <aside className="report-aside">
          <section className="surface-card methodology-card">
            <ChartHeading title="Methodology" detail="Active portfolio calculations" />
            <p>{metrics.customers.toLocaleString()} records · contract, tenure, monthly charges, and churn labels.</p>
            <span className="validated-note"><ShieldCheck size={14} /> Calculated from the active dataset</span>
          </section>
          <section className="surface-card export-card">
            <div className="export-icon"><FileText size={17} /></div>
            <h3>Current data snapshot</h3>
            <p>Download the metrics and customer rows currently shown in the workspace.</p>
            <Button className="secondary-action" onClick={downloadSnapshot} variant="outline"><ArrowDownToLine size={14} /> Export JSON</Button>
          </section>
          <div className="report-source-note"><ShieldCheck size={14} />Report content reflects {datasetName}.</div>
        </aside>
      </div>
    </>
  );
}