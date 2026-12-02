export interface VoiceSetupNeeds
{
  /** In order (the voice activity detector with a recognizer). */
  readonly install: readonly string[];
  /** Such as Whisper's full-precision files for DirectML, after the model is installed. */
  readonly runtimeFiles: readonly { readonly id: string; readonly runtime: string }[];
  readonly engines: readonly string[];
  readonly megabytes: number;
  /** Its engine is missing and cannot be set up here. */
  readonly blocked: boolean;
}
