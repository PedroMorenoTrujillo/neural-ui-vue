export interface NeuSignaturePoint {
  readonly x: number;
  readonly y: number;
}
export type NeuSignature = readonly (readonly NeuSignaturePoint[])[];
