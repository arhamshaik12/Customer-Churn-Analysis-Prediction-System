import { trainModelSet, type TrainingResult } from "./churn-model";
import type { CustomerRecord } from "./churn";

interface TrainingRequest {
  rows: CustomerRecord[];
}

type TrainingResponse =
  | { type: "stage"; stage: string; progress: number }
  | { type: "complete"; result: TrainingResult }
  | { type: "error"; message: string };

interface WorkerScope {
  addEventListener(type: "message", listener: (event: MessageEvent<TrainingRequest>) => void): void;
  postMessage(message: TrainingResponse): void;
}

const workerScope = self as unknown as WorkerScope;

workerScope.addEventListener("message", (event) => {
  void trainModelSet(event.data.rows, (stage) => {
    const progress =
      stage === "Training Logistic Regression" ? 20
        : stage === "Training Decision Tree" ? 45
          : stage === "Training Random Forest" ? 70
            : 90;
    workerScope.postMessage({ type: "stage", stage, progress });
  })
    .then((result) => workerScope.postMessage({ type: "complete", result }))
    .catch((error: unknown) => {
      workerScope.postMessage({
        type: "error",
        message: error instanceof Error ? error.message : "Model training could not be completed.",
      });
    });
});