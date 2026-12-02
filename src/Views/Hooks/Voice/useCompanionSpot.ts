import { useEffect } from "react";

import type { CompanionSpot } from "@/Application/Ports/Interfaces/CompanionSpot";
import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";

/** Polled: a layout may move the companion, or a page may have none. */
const LOOK_EVERY_MS = 400;

/** The floating Droppy lands there when the user comes into the app and comes out of there when they leave. */
export function useCompanionSpot(overlay: OverlayPort): void
{
  useEffect(() => {
    let told = "";

    const tell = (): void => {
      const element = document.querySelector("[data-companion-spot]");
      const place = element?.getBoundingClientRect();
      let spot: CompanionSpot | null = null;

      if (place !== undefined && place.width > 0) {
        spot = { x: Math.round(place.x), y: Math.round(place.y), width: Math.round(place.width), height: Math.round(place.height) };
      }

      const key = JSON.stringify(spot);

      if (key !== told) {
        told = key;
        void overlay.tellCompanionSpot(spot).catch(() => undefined);
      }
    };

    tell();
    const timer = window.setInterval(tell, LOOK_EVERY_MS);
    window.addEventListener("resize", tell);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", tell);
    };
  }, [overlay]);
}
