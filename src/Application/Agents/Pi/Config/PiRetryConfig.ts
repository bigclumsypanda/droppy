import type { RetryPolicy } from "@earendil-works/pi-ai";

export const PI_RETRY: RetryPolicy = { enabled: true, maxRetries: 3, baseDelayMs: 2000 };

export const PI_RETRY_DROPPED_CALL = "The provider's reply broke off before this call was complete, so the model was asked again.";
