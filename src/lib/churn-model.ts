import { DecisionTreeClassifier } from "ml-cart";
import LogisticRegression from "ml-logistic-regression";
import { Matrix } from "ml-matrix";
import { RandomForestClassifier } from "ml-random-forest";

import type { CustomerRecord } from "./churn";

export interface ModelEvaluation {
  name: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  rocAuc: number | null;
  confusionMatrix: [[number, number], [number, number]];
}

export interface TrainingResult {
  models: ModelEvaluation[];
  selectedModel: string;
  trainingRows: number;
  testingRows: number;
  sampledRows: number;
  targetColumn: string;
  customerScores: Record<string, number>;
}

type VectorRow = { record: CustomerRecord; vector: number[]; label: number };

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

function shuffle<T>(values: T[], seed: number): T[] {
  const random = seededRandom(seed);
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = result[index];
    const swap = result[swapIndex];
    if (current !== undefined && swap !== undefined) {
      result[index] = swap;
      result[swapIndex] = current;
    }
  }
  return result;
}

function selectRows(rows: CustomerRecord[], limit: number): CustomerRecord[] {
  if (rows.length <= limit) return rows;
  const positives = rows.filter((row) => row.churn);
  const negatives = rows.filter((row) => !row.churn);
  const positiveLimit = Math.max(1, Math.round((limit * positives.length) / rows.length));
  const negativeLimit = Math.max(1, limit - positiveLimit);
  const sampleGroup = (group: CustomerRecord[], count: number) => {
    if (group.length <= count) return group;
    return Array.from({ length: count }, (_, index) => {
      const row = group[Math.floor(((index + 0.5) * group.length) / count)];
      return row;
    }).filter((row): row is CustomerRecord => row !== undefined);
  };
  return [...sampleGroup(positives, positiveLimit), ...sampleGroup(negatives, negativeLimit)];
}

function makeVectors(rows: CustomerRecord[]): VectorRow[] {
  const first = rows[0];
  if (!first) return [];
  const fields = Object.keys(first).filter(
    (field) => field !== "customer_id" && field !== "churn" && !field.toLowerCase().includes("id"),
  );
  const encoders = fields.map((field) => {
    const values = rows.map((row) => row[field]);
    const numeric = values.some((value) => typeof value === "number");
    if (numeric) {
      const numericValues = values.filter((value): value is number => typeof value === "number");
      const min = Math.min(...numericValues);
      const max = Math.max(...numericValues);
      return { field, numeric: true, min, range: max - min, categories: [] as string[] };
    }
    const categories = [...new Set(values.map((value) => String(value ?? "Unknown")))].slice(0, 24);
    return { field, numeric: false, min: 0, range: 1, categories };
  });

  return rows.map((record) => {
    const vector: number[] = [];
    encoders.forEach((encoder) => {
      const value = record[encoder.field];
      if (encoder.numeric) {
        const numeric = typeof value === "number" ? value : encoder.min;
        vector.push(encoder.range > 0 ? (numeric - encoder.min) / encoder.range : 0);
      } else {
        encoder.categories.forEach((category) => {
          vector.push(String(value ?? "Unknown") === category ? 1 : 0);
        });
      }
    });
    if (vector.length === 0) vector.push(0);
    return { record, vector, label: record.churn ? 1 : 0 };
  });
}

function splitRows(rows: VectorRow[]): { training: VectorRow[]; testing: VectorRow[] } {
  const positives = shuffle(rows.filter((row) => row.label === 1), 42);
  const negatives = shuffle(rows.filter((row) => row.label === 0), 43);
  const testingFor = (group: VectorRow[]) =>
    Math.min(Math.max(1, Math.floor(group.length * 0.3)), Math.max(1, group.length - 1));
  const positiveTestCount = testingFor(positives);
  const negativeTestCount = testingFor(negatives);
  const testing = [...positives.slice(0, positiveTestCount), ...negatives.slice(0, negativeTestCount)];
  const training = [...positives.slice(positiveTestCount), ...negatives.slice(negativeTestCount)];
  return { training, testing };
}

function balanceTrainingRows(rows: VectorRow[]): VectorRow[] {
  const positives = rows.filter((row) => row.label === 1);
  const negatives = rows.filter((row) => row.label === 0);
  if (positives.length === 0 || negatives.length === 0) return rows;
  const target = Math.max(positives.length, negatives.length);
  const expand = (group: VectorRow[]) =>
    Array.from({ length: target }, (_, index) => group[index % group.length])
      .filter((row): row is VectorRow => row !== undefined);
  return [...expand(positives), ...expand(negatives)];
}

function rocAuc(labels: number[], scores: number[]): number | null {
  const positives = labels.filter((label) => label === 1).length;
  const negatives = labels.length - positives;
  if (positives === 0 || negatives === 0) return null;

  const ordered = labels
    .map((label, index) => ({ label, score: scores[index] ?? 0 }))
    .sort((left, right) => left.score - right.score);
  let positiveRankSum = 0;
  let start = 0;
  while (start < ordered.length) {
    let end = start + 1;
    while (end < ordered.length && ordered[end]?.score === ordered[start]?.score) end += 1;
    const averageRank = (start + 1 + end) / 2;
    for (let index = start; index < end; index += 1) {
      if (ordered[index]?.label === 1) positiveRankSum += averageRank;
    }
    start = end;
  }

  return Math.round(((positiveRankSum - (positives * (positives + 1)) / 2) / (positives * negatives)) * 1000) / 1000;
}

function evaluate(name: string, labels: number[], predictions: number[], scores: number[]): ModelEvaluation {
  let truePositive = 0;
  let falsePositive = 0;
  let trueNegative = 0;
  let falseNegative = 0;
  labels.forEach((label, index) => {
    const prediction = predictions[index] ?? 0;
    if (label === 1 && prediction === 1) truePositive += 1;
    else if (label === 0 && prediction === 1) falsePositive += 1;
    else if (label === 0 && prediction === 0) trueNegative += 1;
    else falseNegative += 1;
  });
  const accuracy = labels.length > 0 ? (truePositive + trueNegative) / labels.length : 0;
  const precision = truePositive + falsePositive > 0 ? truePositive / (truePositive + falsePositive) : 0;
  const recall = truePositive + falseNegative > 0 ? truePositive / (truePositive + falseNegative) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    name,
    accuracy: round(accuracy),
    precision: round(precision),
    recall: round(recall),
    f1: round(f1),
    rocAuc: rocAuc(labels, scores),
    confusionMatrix: [
      [trueNegative, falsePositive],
      [falseNegative, truePositive],
    ],
  };
}

export async function trainModelSet(
  rows: CustomerRecord[],
  onStage?: (stage: string) => void,
): Promise<TrainingResult> {
  if (rows.length < 10) throw new Error("At least 10 valid customer records are required to train models.");
  if (new Set(rows.map((row) => row.churn)).size < 2) {
    throw new Error("The active dataset needs both churn outcomes to train models.");
  }

  const sampled = selectRows(rows, 1000);
  const vectors = makeVectors(sampled);
  const { training, testing } = splitRows(vectors);
  const balancedTraining = balanceTrainingRows(training);
  const trainingFeatures = balancedTraining.map((row) => row.vector);
  const trainingLabels = balancedTraining.map((row) => row.label);
  const testingFeatures = testing.map((row) => row.vector);
  const testingLabels = testing.map((row) => row.label);
  const evaluations: ModelEvaluation[] = [];

  onStage?.("Training Logistic Regression");
  await new Promise<void>((resolve) => setTimeout(resolve, 25));
  const logistic = new LogisticRegression({ numSteps: 180, learningRate: 0.01 });
  logistic.train(new Matrix(trainingFeatures), Matrix.columnVector(trainingLabels));
  const logisticPredictions = logistic.predict(new Matrix(testingFeatures));
  evaluations.push(evaluate("Logistic Regression", testingLabels, logisticPredictions, logisticPredictions));

  onStage?.("Training Decision Tree");
  await new Promise<void>((resolve) => setTimeout(resolve, 25));
  const tree = new DecisionTreeClassifier({ gainFunction: "gini", maxDepth: 5, minNumSamples: 4 });
  tree.train(trainingFeatures, trainingLabels);
  const treePredictions = tree.predict(testingFeatures);
  evaluations.push(evaluate("Decision Tree", testingLabels, treePredictions, treePredictions));

  onStage?.("Training Random Forest");
  await new Promise<void>((resolve) => setTimeout(resolve, 25));
  const forest = new RandomForestClassifier({
    maxFeatures: 0.8,
    nEstimators: 24,
    noOOB: true,
    replacement: true,
    seed: 42,
    treeOptions: { maxDepth: 6, minNumSamples: 4 },
    useSampleBagging: true,
  });
  forest.train(trainingFeatures, trainingLabels);
  const forestPredictions = forest.predict(testingFeatures);
  const forestScores = forest.predictProbability(testingFeatures, 1);
  evaluations.push(evaluate("Random Forest", testingLabels, forestPredictions, forestScores));

  onStage?.("Scoring customer records");
  const fullVectors = makeVectors(rows);
  const scores = forest.predictProbability(
    fullVectors.map((row) => row.vector),
    1,
  );
  const customerScores: Record<string, number> = {};
  fullVectors.forEach((item, index) => {
    const score = scores[index];
    if (score !== undefined) customerScores[item.record.customer_id] = score;
  });

  return {
    models: evaluations,
    selectedModel: "Random Forest",
    trainingRows: training.length,
    testingRows: testing.length,
    sampledRows: sampled.length,
    targetColumn: "churn",
    customerScores,
  };
}