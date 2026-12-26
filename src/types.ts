// Shared TypeScript definitions for the Process Control and Simulation App

export interface LaplaceStep {
  stepNumber: number;
  title: string;
  explanation: string;
  mathExpression: string;
}

export interface LaplaceResult {
  title: string;
  steps: LaplaceStep[];
  finalResult: string;
  hints: string[];
}

export interface IdentifiedParameter {
  symbol: string;
  value: string;
  unit?: string;
  description?: string;
}

export interface SecondaryEquation {
  equation: string;
  description: string;
  application: string;
}

export interface NumericalSummary {
  hasNumericValues: boolean;
  parametersFound?: IdentifiedParameter[];
  secondaryEquationsFound?: SecondaryEquation[];
  tauNumeric?: string;
  gainsNumeric?: string;
  transferFunctionNumeric?: string;
  explanation?: string;
}

export interface ModelingStep {
  title: string;
  explanation: string;
  math: string;
  numericalMath?: string;
  blockDiagramDesc?: string;
}

export interface ModelingResult {
  title: string;
  hasParametersOrSecondaryEquations?: boolean;
  identifiedParameters?: IdentifiedParameter[];
  secondaryEquations?: SecondaryEquation[];
  numericalSummary?: NumericalSummary;
  stepA: ModelingStep;
  stepB: ModelingStep;
  stepC: ModelingStep;
  stepD: ModelingStep;
  stepE: ModelingStep;
  stepF: ModelingStep;
  stepG: ModelingStep;
  stepH: ModelingStep;
}

export type TabType = "laplace" | "smith" | "diagrams" | "modeling";
