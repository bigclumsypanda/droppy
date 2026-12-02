import type { ProviderCapabilityState } from "@/Application/Ports/Types/ProviderCapabilityState";

/** Booleans and null stay accepted for older databases and callers; new records are normalized to `yes`/`no`/`unknown`. */
export type ProviderCapabilityValue = ProviderCapabilityState | boolean | null;
