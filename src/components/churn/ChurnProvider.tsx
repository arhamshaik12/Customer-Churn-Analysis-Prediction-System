import Papa from "papaparse";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables, TablesInsert } from "@/integrations/supabase/types";
import { createDemoDataset, normalizeDataset, type CellValue, type CustomerRecord } from "@/lib/churn";
import type { TrainingResult } from "@/lib/churn-model";

type SavedDataset = Tables<"churn_datasets">;
type TrainingWorkerResponse =
  | { type: "stage"; stage: string; progress: number }
  | { type: "complete"; result: TrainingResult }
  | { type: "error"; message: string };

interface ChurnContextValue {
  rows: CustomerRecord[];
  columns: string[];
  datasetName: string;
  qualityScore: number;
  isDemo: boolean;
  user: User | null;
  authLoading: boolean;
  cloudLoading: boolean;
  cloudError: string | null;
  trainingStage: string | null;
  trainingProgress: number;
  evaluation: TrainingResult | null;
  replaceDataset: (file: File) => Promise<{ rowCount: number; droppedRows: number }>;
  trainModels: () => Promise<void>;
  signOut: () => Promise<void>;
}

const ChurnContext = createContext<ChurnContextValue | null>(null);

const DEFAULT_COLUMNS = ["customer_id", "contract", "tenure", "monthly_charges", "churn"];

function customerRecordFromJson(value: Json): CustomerRecord | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const cells: Record<string, CellValue> = {};
  for (const [key, cell] of Object.entries(value)) {
    if (
      cell === null ||
      typeof cell === "string" ||
      typeof cell === "boolean" ||
      (typeof cell === "number" && Number.isFinite(cell))
    ) {
      cells[key] = cell;
    } else {
      return null;
    }
  }

  const customerId = cells["customer_id"];
  const contract = cells["contract"];
  const tenure = cells["tenure"];
  const monthlyCharges = cells["monthly_charges"];
  const churn = cells["churn"];
  if (
    typeof customerId !== "string" ||
    typeof contract !== "string" ||
    typeof tenure !== "number" ||
    typeof monthlyCharges !== "number" ||
    typeof churn !== "boolean"
  ) {
    return null;
  }

  return { ...cells, customer_id: customerId, contract, tenure, monthly_charges: monthlyCharges, churn };
}

async function loadActiveDataset(): Promise<{ dataset: SavedDataset; rows: CustomerRecord[] } | null> {
  const { data: dataset, error: datasetError } = await supabase
    .from("churn_datasets")
    .select("*")
    .eq("is_active", true)
    .maybeSingle();
  if (datasetError) throw datasetError;
  if (!dataset) return null;

  const rows: CustomerRecord[] = [];
  const pageSize = 1000;
  for (let start = 0; start < dataset.row_count; start += pageSize) {
    const end = Math.min(start + pageSize - 1, dataset.row_count - 1);
    const { data, error } = await supabase
      .from("churn_customer_records")
      .select("row_index, record_data")
      .eq("dataset_id", dataset.id)
      .order("row_index", { ascending: true })
      .range(start, end);
    if (error) throw error;
    for (const item of data ?? []) {
      const record = customerRecordFromJson(item.record_data);
      if (record) rows.push(record);
    }
    if (!data || data.length < pageSize) break;
  }

  if (rows.length !== dataset.row_count) {
    throw new Error("The saved dataset is incomplete.");
  }
  return { dataset, rows };
}

export function ChurnProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [rows, setRows] = useState<CustomerRecord[]>(() => createDemoDataset());
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  const [datasetName, setDatasetName] = useState("Synthetic telecom portfolio");
  const [qualityScore, setQualityScore] = useState(100);
  const [isDemo, setIsDemo] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [trainingStage, setTrainingStage] = useState<string | null>(null);
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [evaluation, setEvaluation] = useState<TrainingResult | null>(null);

  const resetToDemo = useCallback(() => {
    setRows(createDemoDataset());
    setColumns(DEFAULT_COLUMNS);
    setDatasetName("Synthetic telecom portfolio");
    setQualityScore(100);
    setIsDemo(true);
    setEvaluation(null);
    setCloudError(null);
  }, []);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    }).catch(() => {
      if (active) setAuthLoading(false);
    });

    const { data: authData } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") {
        setUser(session?.user ?? null);
        setAuthLoading(false);
        return;
      }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (event === "SIGNED_OUT") resetToDemo();
      setUser(session?.user ?? null);
      setAuthLoading(false);
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });

    return () => {
      active = false;
      authData.subscription.unsubscribe();
    };
  }, [queryClient, resetToDemo, router]);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      resetToDemo();
      setCloudLoading(false);
      return () => { cancelled = true; };
    }

    setCloudLoading(true);
    setCloudError(null);
    void loadActiveDataset().then((saved) => {
      if (cancelled) return;
      if (!saved) {
        resetToDemo();
        return;
      }
      setRows(saved.rows);
      setColumns(Array.isArray(saved.dataset.columns)
        ? saved.dataset.columns.filter((column): column is string => typeof column === "string")
        : DEFAULT_COLUMNS);
      setDatasetName(saved.dataset.name);
      setQualityScore(saved.dataset.quality_score);
      setIsDemo(false);
      setEvaluation(null);
    }).catch(() => {
      if (!cancelled) setCloudError("Your saved customer file could not be loaded. The sample data remains available.");
    }).finally(() => {
      if (!cancelled) setCloudLoading(false);
    });

    return () => { cancelled = true; };
  }, [resetToDemo, user?.id]);

  const replaceDataset = useCallback(async (file: File) => {
    const owner = user;
    if (!owner) throw new Error("Sign in before saving a customer file.");
    if (!file.name.toLowerCase().endsWith(".csv")) {
      throw new Error("Choose a CSV file to continue.");
    }
    const parsed = Papa.parse<Record<string, string>>(await file.text(), {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
    });
    if (parsed.errors.length > 0) {
      throw new Error("This CSV could not be read. Check its rows and try again.");
    }
    const headers = parsed.meta.fields;
    if (!headers || headers.length === 0) {
      throw new Error("The CSV needs a header row with customer columns.");
    }

    const normalized = normalizeDataset(headers, parsed.data);
    const name = file.name.replace(/\.csv$/i, "");
    const { data: previous, error: previousError } = await supabase
      .from("churn_datasets")
      .select("id")
      .eq("is_active", true)
      .maybeSingle();
    if (previousError) throw new Error("The current saved dataset could not be replaced. Try again.");

    const { data: created, error: createError } = await supabase
      .from("churn_datasets")
      .insert({
        owner_id: owner.id,
        name,
        filename: file.name,
        row_count: normalized.rows.length,
        columns: normalized.columns,
        quality_score: normalized.qualityScore,
        is_active: false,
      })
      .select("id")
      .single();
    if (createError || !created) throw new Error("The customer file could not be saved to your private workspace.");
    const createdId = created.id;

    async function removeCreatedDataset() {
      await supabase.from("churn_datasets").delete().eq("id", createdId);
    }

    for (let start = 0; start < normalized.rows.length; start += 250) {
      const batch: TablesInsert<"churn_customer_records">[] = normalized.rows
        .slice(start, start + 250)
        .map((record, offset) => ({
          dataset_id: createdId,
          owner_id: owner.id,
          row_index: start + offset,
          customer_id: record.customer_id,
          record_data: record,
        }));
      const { error } = await supabase.from("churn_customer_records").insert(batch);
      if (error) {
        await removeCreatedDataset();
        throw new Error("The customer file could not be saved to your private workspace.");
      }
    }

    if (previous) {
      const { error } = await supabase.from("churn_datasets").update({ is_active: false }).eq("id", previous.id);
      if (error) {
        await removeCreatedDataset();
        throw new Error("The current saved dataset could not be replaced. Try again.");
      }
    }
    const { error: activateError } = await supabase
      .from("churn_datasets")
      .update({ is_active: true })
      .eq("id", createdId);
    if (activateError) {
      if (previous) await supabase.from("churn_datasets").update({ is_active: true }).eq("id", previous.id);
      await removeCreatedDataset();
      throw new Error("The customer file could not be made active. Your previous dataset is unchanged.");
    }
    if (previous) await supabase.from("churn_datasets").delete().eq("id", previous.id);

    setRows(normalized.rows);
    setColumns(normalized.columns);
    setDatasetName(name);
    setQualityScore(normalized.qualityScore);
    setIsDemo(false);
    setEvaluation(null);
    setCloudError(null);
    return { rowCount: normalized.rows.length, droppedRows: normalized.droppedRows };
  }, [user]);

  const trainModels = useCallback(async () => {
    if (trainingStage !== null) return;
    setTrainingStage("Preparing feature set");
    setTrainingProgress(5);
    const worker = new Worker(new URL("../../lib/churn-model.worker.ts", import.meta.url), { type: "module" });
    try {
      await new Promise<void>((resolve, reject) => {
        worker.addEventListener("message", (event) => {
          const message = event.data as TrainingWorkerResponse;
          if (message.type === "stage") {
            setTrainingStage(message.stage);
            setTrainingProgress(message.progress);
            return;
          }
          if (message.type === "complete") {
            setEvaluation(message.result);
            resolve();
            return;
          }
          reject(new Error(message.message));
        });
        worker.addEventListener("error", () => reject(new Error("Model training could not be completed.")), { once: true });
        worker.postMessage({ rows });
      });
    } finally {
      worker.terminate();
      setTrainingStage(null);
      setTrainingProgress(0);
    }
  }, [rows, trainingStage]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error("You could not be signed out. Please try again.");
  }, [queryClient]);

  const value = useMemo(
    () => ({
      rows,
      columns,
      datasetName,
      qualityScore,
      isDemo,
      user,
      authLoading,
      cloudLoading,
      cloudError,
      trainingStage,
      trainingProgress,
      evaluation,
      replaceDataset,
      trainModels,
      signOut,
    }),
    [rows, columns, datasetName, qualityScore, isDemo, user, authLoading, cloudLoading, cloudError, trainingStage, trainingProgress, evaluation, replaceDataset, trainModels, signOut],
  );

  return <ChurnContext.Provider value={value}>{children}</ChurnContext.Provider>;
}

export function useChurnData(): ChurnContextValue {
  const value = useContext(ChurnContext);
  if (!value) throw new Error("ChurnProvider is missing from the application tree.");
  return value;
}