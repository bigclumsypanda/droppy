import { createContext } from "react";

/** Null where there is no stored history (a composer outside the app). */
export const PromptRecallContext = createContext<(() => Promise<readonly string[]>) | null>(null);
