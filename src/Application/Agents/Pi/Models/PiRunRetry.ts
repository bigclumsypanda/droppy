import type { AssistantMessage, RetryPolicy } from "@earendil-works/pi-ai";
import { isContextOverflow, isRetryableAssistantError, retryDelayMs } from "@earendil-works/pi-ai";

export class PiRunRetry
{
  private readonly policy: RetryPolicy;
  private readonly contextWindow: number;
  private attempts = 0;

  constructor(policy: RetryPolicy, contextWindow: number)
  {
    this.policy = policy;
    this.contextWindow = contextWindow;
  }

  get attempt(): number
  {
    return this.attempts;
  }

  due(message: AssistantMessage, aborted: boolean): boolean
  {
    if (!this.policy.enabled || aborted || message.stopReason !== "error" || this.attempts >= this.policy.maxRetries) {
      return false;
    }

    return !isContextOverflow(message, this.contextWindow) && isRetryableAssistantError(message);
  }

  succeeded(message: AssistantMessage): void
  {
    if (message.stopReason !== "error" && message.stopReason !== "aborted") {
      this.attempts = 0;
    }
  }

  async wait(signal: AbortSignal | undefined): Promise<boolean>
  {
    this.attempts += 1;

    const delay = retryDelayMs(this.policy, this.attempts);

    if (signal?.aborted === true) {
      return false;
    }

    return new Promise((resolve) => {
      const done = (resumed: boolean): void => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", aborted);
        resolve(resumed);
      };

      const aborted = (): void => done(false);
      const timer = setTimeout(() => done(true), delay);

      signal?.addEventListener("abort", aborted, { once: true });
    });
  }
}
