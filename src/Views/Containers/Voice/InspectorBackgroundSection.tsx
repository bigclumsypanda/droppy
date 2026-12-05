import { useAuiState } from "@assistant-ui/react";
import { BellRing, Square, TerminalSquare } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { BackgroundJob } from "@/Application/Agents/Interfaces/BackgroundJob";
import type { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import { InspectorSection, StatusDot } from "@/Views/Components/Voice/InspectorSection";
import { useBackgroundWork } from "@/Views/Hooks/Chat/useBackgroundWork";
import { InspectorTime } from "@/Views/Models/Voice/InspectorTime";
import type { WhiteboardCallState } from "@/Views/Models/Voice/Types/WhiteboardCallState";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

function jobState(job: BackgroundJob): WhiteboardCallState
{
  if (job.ended === null) {
    return "running";
  }

  return job.ended.stopped || job.ended.exitCode === null || job.ended.exitCode === 0 ? "done" : "failed";
}

export function InspectorBackgroundSection({ background }: { readonly background: AgentBackground })
{
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();
  const chatId = useAuiState((state) => state.threadListItem.remoteId) ?? null;
  const { jobs, reminders, now } = useBackgroundWork(background, chatId);
  const running = jobs.filter((job) => job.ended === null).length;

  const stop = (job: BackgroundJob): void => {
    if (chatId === null) {
      return;
    }

    void background.stop(background.job(chatId, job.id)).catch((error: unknown) => notify(error instanceof Error ? error.message : String(error), { tone: "error" }));
  };

  if (jobs.length === 0 && reminders.length === 0) {
    return null;
  }

  return (
    <InspectorSection id="background" resizable icon={<TerminalSquare aria-hidden="true" className="size-3.5" />} title={t("inspector.background")} detail={String(running + reminders.length)}>
      <ul className="flex flex-col gap-1" data-testid="inspector-background">
        {jobs.map((job) => {
          const ended = job.ended;
          const took = Math.max(0, Math.round((now - job.startedAt) / 1000));

          return (
            <li key={job.id} className="group flex h-6 items-center gap-2 text-xs">
              <StatusDot state={jobState(job)} />
              <code className="min-w-0 flex-1 truncate font-mono text-[11px]" title={`${job.command}\n${job.cwd}`}>{job.command}</code>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {ended === null ? t("inspector.runningFor", { time: InspectorTime.span(took) }) : t(ended.stopped ? "inspector.stopped" : "inspector.ended", { code: ended.exitCode ?? "–" })}
              </span>
              {ended === null && (
                <button
                  type="button"
                  className="-mr-1 grid size-5 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={t("inspector.stopJob", { command: job.command })}
                  title={t("inspector.stopJob", { command: job.command })}
                  onClick={() => stop(job)}
                >
                  <Square aria-hidden="true" className="size-2.5 fill-current" />
                </button>
              )}
            </li>
          );
        })}
        {reminders.map((reminder) => (
          <li key={reminder.id} className="flex h-6 items-center gap-2 text-xs">
            <BellRing aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate" title={reminder.note}>{reminder.note}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">{t("inspector.dueIn", { time: InspectorTime.span(Math.max(0, Math.round((reminder.dueAt - now) / 1000))) })}</span>
          </li>
        ))}
      </ul>
    </InspectorSection>
  );
}
