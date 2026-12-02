import { ReactPerformanceTracks } from "./ReactPerformanceTracks";

// Side-effect module: `main.tsx` imports it first so it runs before `react-dom`
// evaluates its one-time Performance Tracks capability check.
if (import.meta.env.DEV) {
  ReactPerformanceTracks.disable(console);
}
