import { ThreadListPrimitive } from "@assistant-ui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";

const LONG_CONVERSATION_LOAD = 0.7;
const FULL_CONVERSATION_LOAD = 0.9;

export function ContextLoadNotice({ load }: { readonly load: number })
{
  const { t } = useTranslation("editor");

  if (load < LONG_CONVERSATION_LOAD) {
    return null;
  }

  const full = load >= FULL_CONVERSATION_LOAD;

  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs duration-300 animate-in fade-in-0 slide-in-from-bottom-1",
        full ? "bg-destructive/10 text-destructive" : "bg-chart-4/15 text-foreground",
      )}
    >
      <span className="min-w-0 flex-1">{t(full ? "chat.conversationFull" : "chat.conversationLong")}</span>
      <ThreadListPrimitive.New className="shrink-0 rounded-md px-2 py-0.5 font-medium underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring">
        {t("chat.startFresh")}
      </ThreadListPrimitive.New>
    </div>
  );
}
