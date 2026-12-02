import { Check, Copy, ExternalLink, LoaderCircle, LogIn, Play, Square, X } from "lucide-react";
import { useContext, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { InlineMarkdown } from "@/Views/Components/Chat/InlineMarkdown";
import { Button } from "@/Views/Components/Ui/button";
import { WhiteboardCard } from "@/Views/Components/Voice/WhiteboardCards";
import { cn } from "@/Views/Lib/Cn/cn";
import type { WhiteboardActionRun } from "@/Views/Models/Voice/Interfaces/WhiteboardActionRun";
import { LinkHost } from "@/Views/Models/Voice/LinkHost";
import type { WhiteboardActionState } from "@/Views/Models/Voice/Types/WhiteboardActionState";
import type { WhiteboardItem } from "@/Views/Models/Voice/Types/WhiteboardItem";
import { WhiteboardActions } from "@/Views/Models/Voice/WhiteboardActions";
import { WhiteboardActionsContext } from "@/Views/Models/Voice/WhiteboardActionsContext";

/**
 * Nothing runs until a button is pressed; what came of it goes to the agent as the user's next message. A block
 * already answered (this time, or in a chat read again) runs no more.
 */
export function ActionCard({ item, order, onAnswer, disabled, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "action" }>;
  readonly order: number;
  readonly onAnswer: (text: string) => void;
  readonly disabled: boolean;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const actions = useContext(WhiteboardActionsContext);
  const runId = useId();
  const [state, setState] = useState<WhiteboardActionState>({ phase: "idle" });
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);
  const action = item.action;
  // A chat read again: the message the block sent then is the one that followed it.
  const answeredBefore = state.phase === "idle" && item.answer !== null && item.answer.startsWith("[I ");
  const locked = disabled || actions === null || state.phase !== "idle" || answeredBefore;

  const copy = (text: string): void => {
    void navigator.clipboard.writeText(text).then(() => setCopied(true), () => undefined);
  };

  const finish = (message: string, ok: boolean, output?: string): void => {
    setState({ phase: "done", ok, line: WhiteboardActions.said(message), ...(output === undefined ? {} : { output }) });
    onAnswer(message);
  };

  const run = (command: string): void => {
    if (actions === null) {
      return;
    }

    setState({ phase: "busy" });

    void actions.run(command, `whiteboard-action-${item.id}-${runId}`).then(
      (ran: WhiteboardActionRun) => finish(ran.message, ran.exitCode === 0, ran.output),
      (error: unknown) => finish(`[Running \`${command}\` from the block failed: ${error instanceof Error ? error.message : String(error)}]`, false),
    );
  };

  const signIn = (server: string): void => {
    if (actions === null) {
      return;
    }

    setState({ phase: "busy" });

    void actions.signIn(server).then(
      (message) => finish(message, message.startsWith("[I signed in")),
      (error: unknown) => finish(`[Signing in to the MCP server ${server} did not work: ${error instanceof Error ? error.message : String(error)}]`, false),
    );
  };

  return (
    <WhiteboardCard kind="action" heading={item.title ?? t("inspector.kinds.action")} order={order} className={className}>
      <div className="flex flex-col gap-3 px-4 py-3" data-testid="action-card" data-action={action?.kind ?? "none"}>
        {item.text !== null && (
          <p className="text-sm text-pretty text-muted-foreground">
            <InlineMarkdown text={item.text} />
          </p>
        )}
        {action?.kind === "command" && (
          <pre className="overflow-x-auto rounded-md border bg-muted px-3 py-2 font-mono text-[0.8rem] leading-relaxed whitespace-pre-wrap break-all" data-testid="action-command">
            {action.command}
          </pre>
        )}
        {action?.kind === "link" && (
          <p className="flex min-w-0 flex-col rounded-md border bg-muted px-3 py-2" title={action.url}>
            <span className="truncate text-sm font-medium">{LinkHost.of(action.url)}</span>
            <span className="truncate font-mono text-xs text-muted-foreground" data-testid="action-url">{action.url}</span>
          </p>
        )}
        {action?.kind === "sign_in" && (
          <p className="text-sm">
            {t("whiteboard.action.signInTo")} <span className="font-mono font-medium">{action.server}</span>
          </p>
        )}
        {state.phase === "done" && (
          <div className="flex flex-col gap-2" role="status">
            <p className={cn("flex items-center gap-1.5 text-sm", state.ok ? "text-foreground" : "text-destructive")}>
              {state.ok ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <X aria-hidden="true" className="size-4 shrink-0" />}
              <span className="min-w-0 break-words">{state.line.replace(/^\[|\]$/gu, "")}</span>
            </p>
            {state.output !== undefined && state.output.length > 0 && (
              <pre className="max-h-48 overflow-auto rounded-md border bg-muted/60 px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all">{state.output}</pre>
            )}
          </div>
        )}
        {answeredBefore && <p className="text-sm text-muted-foreground" role="status">{WhiteboardActions.said(item.answer ?? "").replace(/^\[|\]$/gu, "")}</p>}
      </div>
      {action !== null && (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-3 py-2">
          {action.kind === "command" && (
            <>
              <span className="mr-auto text-xs text-muted-foreground">{t("whiteboard.action.runsHere")}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => copy(action.command)}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {t(copied ? "whiteboard.action.copied" : "whiteboard.copy")}
              </Button>
              {state.phase === "busy" && (
                <Button type="button" variant="outline" size="sm" onClick={() => actions?.stop(`whiteboard-action-${item.id}-${runId}`)}>
                  <Square aria-hidden="true" />
                  {t("whiteboard.action.stop")}
                </Button>
              )}
              {state.phase !== "busy" && (
                <Button type="button" size="sm" disabled={locked} onClick={() => run(action.command)}>
                  <Play aria-hidden="true" />
                  {t("whiteboard.action.run")}
                </Button>
              )}
            </>
          )}
          {action.kind === "link" && (
            <>
              <Button type="button" variant="ghost" size="sm" onClick={() => copy(action.url)}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {t(copied ? "whiteboard.action.copied" : "whiteboard.action.copyLink")}
              </Button>
              <Button
                type="button"
                variant={opened ? "outline" : "default"}
                size="sm"
                disabled={disabled || actions === null || answeredBefore}
                onClick={() => void actions?.open(action.url).then(() => setOpened(true), () => undefined)}
              >
                <ExternalLink aria-hidden="true" />
                {t("whiteboard.action.open")}
              </Button>
              {opened && (
                <Button type="button" size="sm" disabled={locked} onClick={() => finish(WhiteboardActions.opened(action.url, item.title), true)}>
                  <Check aria-hidden="true" />
                  {t("whiteboard.action.done")}
                </Button>
              )}
            </>
          )}
          {action.kind === "sign_in" && (
            <Button type="button" size="sm" disabled={locked} onClick={() => signIn(action.server)}>
              {state.phase === "busy" ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : <LogIn aria-hidden="true" />}
              {t(state.phase === "busy" ? "whiteboard.action.signingIn" : "whiteboard.action.signIn")}
            </Button>
          )}
        </div>
      )}
    </WhiteboardCard>
  );
}
