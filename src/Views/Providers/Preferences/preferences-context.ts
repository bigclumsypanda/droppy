import { createContext } from "react";

import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";

export const PreferencesContext = createContext<PreferencesService | null>(null);
