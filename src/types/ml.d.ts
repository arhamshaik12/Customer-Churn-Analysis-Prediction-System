declare module "ml-cart" {
  export class DecisionTreeClassifier {
    constructor(options?: {
      gainFunction?: string;
      maxDepth?: number;
      minNumSamples?: number;
    });
    train(trainingSet: number[][], trainingLabels: number[]): void;
    predict(toPredict: number[][]): number[];
  }
}

declare module "ml-logistic-regression" {
  import type { Matrix } from "ml-matrix";

  export default class LogisticRegression {
    constructor(options?: { numSteps?: number; learningRate?: number });
    train(features: Matrix, labels: Matrix): void;
    predict(features: Matrix): number[];
  }
}