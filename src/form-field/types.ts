export interface NeuFormSummaryError {
  readonly controlId: string;
  readonly message: string;
  /** Reveal a hidden control. Return a promise if revealing it requires asynchronous work. */
  readonly reveal?: () => void | Promise<void>;
}
