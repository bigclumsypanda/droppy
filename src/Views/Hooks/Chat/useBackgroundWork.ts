import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import type { AgentReminder } from "@/Application/Agents/Interfaces/AgentReminder";
import type { BackgroundJob } from "@/Application/Agents/Interfaces/BackgroundJob";
import type { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import { INSPECTOR_CLOCK_MS } from "@/Views/Models/Voice/Config/InspectorConfig";

/** The time ticks each second while a job runs or a reminder waits, so their times move. */
export function useBackgroundWork(background: AgentBackground, chatId: string | null): { readonly jobs: readonly BackgroundJob[]; readonly reminders: readonly AgentReminder[]; readonly now: number }
{
  const revision = useSyncExternalStore((listener) => background.watch(listener), () => background.revision);

  const work = useMemo(() => ({
    revision,
    jobs: chatId === null ? [] : background.list(chatId).map((job) => ({ ...job })),
    reminders: chatId === null ? [] : background.remindersOf(chatId),
  }), [background, chatId, revision]);

  const [now, setNow] = useState(() => Date.now());
  const ticking = work.reminders.length > 0 || work.jobs.some((job) => job.ended === null);

  useEffect(() => {
    if (!ticking) {
      return;
    }

    setNow(Date.now());

    const timer = window.setInterval(() => setNow(Date.now()), INSPECTOR_CLOCK_MS);

    return () => window.clearInterval(timer);
  }, [ticking]);

  return { jobs: work.jobs, reminders: work.reminders, now };
}
