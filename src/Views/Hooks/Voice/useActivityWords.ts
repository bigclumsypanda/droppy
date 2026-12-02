import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { ActivityWording } from "@/Views/Models/Voice/ActivityWording";
import type { AgentActivity } from "@/Views/Models/Voice/AgentActivity";
import { BubbleActivity } from "@/Views/Models/Voice/BubbleActivity";
import { AGENT_ACTIVITY_PACE } from "@/Views/Models/Voice/Config/AgentActivityConfig";

/**
 * `saying` is looked at a few times a second: between its sentences Droppy is working again. Null otherwise, so the
 * bubble goes.
 */
export function useActivityWords(activity: AgentActivity, state: { readonly working: boolean; readonly dictating: boolean; readonly here: boolean; readonly saying?: () => boolean }): string | null
{
  const { t } = useTranslation("voice");
  const { working, dictating, here, saying } = state;
  const kind = useSyncExternalStore((listener) => activity.subscribe(listener), () => activity.current);
  const [wording] = useState(() => new ActivityWording());
  const [key, setKey] = useState<string | null>(null);
  const [sayingNow, setSayingNow] = useState(false);

  useEffect(() => {
    if (!working || saying === undefined) {
      setSayingNow(false);

      return;
    }

    const look = (): void => setSayingNow(saying());

    look();

    const timer = window.setInterval(look, AGENT_ACTIVITY_PACE.sayingLookMs);

    return () => window.clearInterval(timer);
  }, [saying, working]);

  // Droppy floating over the other windows says it there instead (`here` false).
  const shown = here ? BubbleActivity.of({ dictating, working: working && !sayingNow, activity: kind }) : null;

  useEffect(() => {
    const update = (): void => setKey(wording.key(shown, performance.now()));

    update();

    // Thinking is said anew now and then: the words are looked at again on that beat.
    if (shown !== "thinking") {
      return;
    }

    const timer = window.setInterval(update, AGENT_ACTIVITY_PACE.rethinkMs / 2);

    return () => window.clearInterval(timer);
  }, [shown, wording]);

  return key === null ? null : t(key);
}
