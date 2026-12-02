import type { ModelsDevModelMetadata } from "@/Application/Providers/Pi/Types/ModelsDevModelMetadata";

/** Keyed by provider id, then model id. */
export type ModelsDevCatalog = ReadonlyMap<string, ReadonlyMap<string, ModelsDevModelMetadata>>;
