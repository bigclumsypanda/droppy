/** `microphone-denied`, or the error's message. */
export class MicrophoneProblem
{
  static of(error: unknown): string
  {
    if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError")) {
      return "microphone-denied";
    }

    return error instanceof Error ? error.message : String(error);
  }
}
