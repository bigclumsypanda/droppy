import { CapabilityValueNormalizer } from "@/Application/Providers/Capabilities/CapabilityValueNormalizer";

import type { CapabilityModel } from "../Interfaces/CapabilityModel";
import type { ImageInputDecision } from "../Interfaces/ImageInputDecision";

export class CapabilityPolicy
{
  /** Unknown capability metadata counts as supported; only an explicit "no" blocks images. */
  static evaluateImageInput(model: CapabilityModel): ImageInputDecision
  {
    if (CapabilityValueNormalizer.state(model.capabilities.supportsImageInput) === "no") {
      return { allowed: false, warning: "none", requiresVerification: false, reason: "image-input-not-supported" };
    }

    return { allowed: true, warning: "none", requiresVerification: false };
  }
}
