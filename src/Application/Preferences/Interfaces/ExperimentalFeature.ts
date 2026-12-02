import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";

/** Every experiment starts switched off. */
export interface ExperimentalFeature
{
  readonly id: ExperimentalFeatureId;
  readonly labelKey: string;
  readonly descriptionKey: string;
  readonly defaultEnabled: false;
}
