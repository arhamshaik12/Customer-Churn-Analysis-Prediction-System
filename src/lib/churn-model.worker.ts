import { trainModelSet, type TrainingResult } from "./churn-model";
import type { CustomerRecord } from "./churn";

interface TrainingRequest {
  rows: CustomerRecord[];
}

type TrainingResponse =
  | { type: "stage"; stage: string }
  | { type: "complete"; result: TrainingResult }
  | { type: "error"; message: string };

interface WorkerScope {
  addEventListener(type: "message", listener: (event: MessageEvent<TrainingRequest>) => void): void;
  postMessage(message: TrainingResponse): void;
}

const workerScope = self as unknown as WorkerScope;

workerScope.addEventListener("message", (event) => {
  void trainModelSet(event.data.rows, (stage) => {
    workerScope.postMessage({ type: "stage", stage });
  })
    .then((result) => workerScope.postMessage({ type: "complete", result }))
    .catch((error: unknown) => {
      workerScope.postMessage({
        type: "error",
        message: error instanceof Error ? error.message : "Model training could not be completed.",
      });
    });
});