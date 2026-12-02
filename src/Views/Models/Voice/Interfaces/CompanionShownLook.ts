import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

import type { CompanionFigureUniforms } from "./CompanionFigureUniforms";

export interface CompanionShownLook
{
  readonly look: CompanionLook;
  readonly figure: CompanionFigureUniforms;
}
