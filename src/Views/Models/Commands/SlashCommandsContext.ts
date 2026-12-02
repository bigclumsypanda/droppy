import { createContext } from "react";

import type { SlashCommandsOffer } from "./Interfaces/SlashCommandsOffer";

/** null where there are none (tests, the browser preview). */
export const SlashCommandsContext = createContext<SlashCommandsOffer | null>(null);
