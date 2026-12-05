import { createContext } from "react";

import type { InspectorLayout } from "@/Views/Models/Voice/Interfaces/InspectorLayout";

export const InspectorLayoutContext = createContext<InspectorLayout | null>(null);
