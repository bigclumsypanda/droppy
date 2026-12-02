import { useEffect, useState } from "react";

import type { SystemAccessPort } from "@/Application/Ports/Interfaces/SystemAccessPort";
import type { SystemAccessState } from "@/Application/Ports/Interfaces/SystemAccessState";

/** The user turns them on in the system's settings, outside the app, so they are read again while watched. */
const WATCH_MS = 1500;

/** Null until the system answered; a system that asks for nothing answers an empty list. */
export function useSystemAccess(port: SystemAccessPort, watching: boolean): readonly SystemAccessState[] | null
{
  const [states, setStates] = useState<readonly SystemAccessState[] | null>(null);

  useEffect(() => {
    let live = true;

    const read = (): void => {
      void port.listSystemAccess().then((next) => {
        if (next.length === 0) {
          window.clearInterval(timer);
        }

        if (live) {
          setStates((previous) => (previous !== null && sameStates(previous, next) ? previous : next));
        }
      }, () => {
        if (live) {
          setStates((previous) => previous ?? []);
        }
      });
    };

    const timer = watching ? window.setInterval(read, WATCH_MS) : undefined;

    read();

    if (watching) {
      window.addEventListener("focus", read);
    }

    return () => {
      live = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", read);
    };
  }, [port, watching]);

  return states;
}

function sameStates(left: readonly SystemAccessState[], right: readonly SystemAccessState[]): boolean
{
  return left.length === right.length && left.every((state, index) => state.access === right[index]?.access && state.grant === right[index]?.grant);
}
