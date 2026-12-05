import { useAuiState } from "@assistant-ui/react";
import { AudioLines, Brain, ChevronRight, FileText, MessageSquareQuote, Wrench } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import type { ChatUserMessage } from "@/Application/Chat/Interfaces/ChatUserMessage";
import { ATTACHMENT_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/AttachmentMentionConfig";
import type { SayLine } from "@/Application/Speech/Interfaces/SayLine";
import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";
import { MarkdownText } from "@/Views/Components/Chat/MarkdownText";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/Views/Components/Ui/collapsible";
import { cn } from "@/Views/Lib/Cn/cn";
import { AttachmentPreview } from "@/Views/Models/Chat/AttachmentPreview";
import { ChatLogTimeline } from "@/Views/Models/Chat/Log/ChatLogTimeline";
import type { ChatLogItem } from "@/Views/Models/Chat/Log/Types/ChatLogItem";

const NEAR_BOTTOM_PX = 48;

export function ChatLog({ onOpenImage }: { readonly onOpenImage: (attachment: ChatAttachmentRef) => void })
{
  const { t } = useTranslation("editor");
  const messages = useAuiState((state) => state.thread.messages);
  const entries = useMemo(() => ChatLogTimeline.of(messages), [messages]);
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const element = scroller.current;
    const content = list.current;

    if (element === null || content === null) {
      return;
    }

    const follow = (): void => {
      if (pinned.current) {
        element.scrollTop = element.scrollHeight;
      }
    };

    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(content);

    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={scroller}
      aria-label={t("chatLog.label")}
      className="h-full overflow-y-auto"
      onScroll={(event) => {
        const element = event.currentTarget;

        pinned.current = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX;
      }}
      data-testid="chat-log"
    >
      {entries.length === 0 && <p className="grid h-full place-items-center text-sm text-muted-foreground">{t("chatLog.empty")}</p>}
      <ol ref={list} className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-6">
        {entries.map((entry) => (
          <li key={entry.message.id} className="duration-300 animate-in fade-in-0 [contain-intrinsic-size:auto_240px] [content-visibility:auto] motion-reduce:animate-none">
            {entry.kind === "user" ? <UserEntry message={entry.message} onOpenImage={onOpenImage} /> : <AssistantEntry message={entry.message} items={entry.items} />}
          </li>
        ))}
      </ol>
    </section>
  );
}

function UserEntry({ message, onOpenImage }: { readonly message: ChatUserMessage; readonly onOpenImage: (attachment: ChatAttachmentRef) => void })
{
  const { t } = useTranslation("editor");
  const text = MentionDirectiveCodec.toPlainText(message.text, [ATTACHMENT_MENTION_TYPE]).trim();

  if (message.notice === true) {
    return (
      <div className="flex flex-col items-center gap-1 text-center" data-testid="chat-log-notice">
        <span className="text-[11px] font-medium text-muted-foreground">{t("chatLog.news")}</span>
        <p className="max-w-[85%] whitespace-pre-wrap rounded-lg border border-dashed px-3 py-1.5 text-xs text-muted-foreground">{text}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2" data-testid="chat-log-user">
      {message.attachments.length > 0 && (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-2">
          {message.attachments.map((attachment) => <AttachmentTile key={attachment.id} attachment={attachment} onOpen={() => onOpenImage(attachment)} />)}
        </div>
      )}
      {text.length > 0 && <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm leading-relaxed">{text}</p>}
      <Time at={message.createdAt} />
    </div>
  );
}

function AttachmentTile({ attachment, onOpen }: { readonly attachment: ChatAttachmentRef; readonly onOpen: () => void })
{
  const { t } = useTranslation("editor");
  const url = AttachmentPreview.urlFor(attachment);

  if (url === null || attachment.documentText) {
    return (
      <span className="flex h-9 max-w-56 items-center gap-2 rounded-lg border bg-card px-3 text-xs" title={attachment.name}>
        <FileText aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{attachment.name.length > 0 ? attachment.name : t("chatLog.file")}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      className="overflow-hidden rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={onOpen}
      title={attachment.name}
      aria-label={t("chat.openImage", { name: attachment.name })}
    >
      <img src={url} alt={attachment.name} width={attachment.width ?? undefined} height={attachment.height ?? undefined} loading="lazy" className="h-24 w-auto max-w-48 object-cover" />
    </button>
  );
}

function AssistantEntry({ message, items }: { readonly message: ChatAssistantMessage; readonly items: readonly ChatLogItem[] })
{
  const { t, i18n } = useTranslation("editor");
  const usage = message.usage ?? null;
  const failed = message.status === "error" || message.status === "cancelled" || message.status === "interrupted";

  return (
    <article className="flex flex-col gap-3" data-testid="chat-log-assistant" data-status={message.status}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 font-medium",
            message.status === "streaming" && "animate-pulse motion-reduce:animate-none",
            failed && "border-destructive/40 text-destructive",
          )}
        >
          {t(`chatLog.status.${message.status}`)}
        </span>
        {message.modelId !== null && <span className="truncate font-mono" translate="no">{message.modelId}</span>}
        {usage !== null && (
          <span className="tabular-nums">{t("chatLog.tokens", { input: usage.inputTokens.toLocaleString(i18n.language), output: usage.outputTokens.toLocaleString(i18n.language) })}</span>
        )}
        <Time at={message.createdAt} />
      </header>
      {items.map((item) => <LogItem key={item.id} item={item} />)}
      {message.truncated && <p className="text-xs text-chart-4">{t("chatLog.truncated")}</p>}
      {message.error !== null && (
        <p className="whitespace-pre-wrap break-words rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive" data-testid="chat-log-error">
          {message.error.message}
        </p>
      )}
    </article>
  );
}

function LogItem({ item }: { readonly item: ChatLogItem })
{
  const { t } = useTranslation("editor");

  switch (item.kind) {
    case "text":
      return <MarkdownText text={item.text} className="text-sm leading-relaxed" />;
    case "reasoning":
      return (
        <Fold icon={<Brain aria-hidden="true" className="size-3.5" />} title={t("chatLog.thinking")} muted>
          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground">{item.text}</p>
        </Fold>
      );
    case "say":
      return <SaidLines lines={item.lines} tool={item.tool} />;
    case "tools":
      return <ToolGroup tools={item.tools} />;
    case "steered":
      return (
        <div className="flex flex-col items-end gap-1" data-testid="chat-log-steered">
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <MessageSquareQuote aria-hidden="true" className="size-3" />
            {item.notice ? t("chatLog.news") : t("chatLog.steered")}
          </span>
          <p className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md px-4 py-2 text-sm", item.notice ? "border border-dashed text-muted-foreground" : "bg-accent")}>
            {MentionDirectiveCodec.toPlainText(item.text, [ATTACHMENT_MENTION_TYPE]).trim()}
          </p>
        </div>
      );
  }
}

function SaidLines({ lines, tool }: { readonly lines: readonly SayLine[]; readonly tool: ChatToolActivity })
{
  const { t } = useTranslation("editor");
  const [open, setOpen] = useState(false);

  return (
    <figure className="flex gap-3 rounded-xl border-l-2 border-voice bg-voice/5 px-3 py-2" data-testid="chat-log-say" data-status={tool.status}>
      <AudioLines aria-label={t("chatLog.said")} className="mt-0.5 size-4 shrink-0 text-voice" />
      <div className="flex min-w-0 flex-col gap-1">
        {lines.map((line) => (
          <p key={line.id} className="text-sm leading-relaxed">
            <span className="mr-2 rounded-md bg-voice/15 px-1.5 py-0.5 font-mono text-[10px] text-voice" translate="no">
              {line.language === undefined ? line.emotion : `${line.emotion} · ${line.language}`}
            </span>
            {line.text}
          </p>
        ))}
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger className="flex items-center gap-1 rounded-md text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronRight aria-hidden="true" className={cn("size-3 transition-transform duration-200 motion-reduce:transition-none", open && "rotate-90")} />
            {t("chatLog.input")}
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-1">
            <Payload text={tool.input ?? null} />
          </CollapsibleContent>
        </Collapsible>
      </div>
    </figure>
  );
}

function ToolGroup({ tools }: { readonly tools: readonly ChatToolActivity[] })
{
  const { t } = useTranslation("editor");
  const names = [...new Set(tools.map((tool) => tool.toolName))].join(", ");
  const running = tools.some((tool) => tool.status === "running" || tool.status === "requested");
  const failed = tools.some((tool) => tool.status === "failed" || tool.status === "conflict");
  let state: "running" | "done" | "failed" = failed ? "failed" : "done";

  if (running) {
    state = "running";
  }

  return (
    <Fold
      icon={<Wrench aria-hidden="true" className="size-3.5" />}
      title={t("chatLog.tools", { count: tools.length })}
      detail={names}
      state={state}
      testId="chat-log-tools"
    >
      <ul className="flex flex-col gap-1">
        {tools.map((tool) => <ToolRow key={tool.toolCallId} tool={tool} />)}
      </ul>
    </Fold>
  );
}

function ToolRow({ tool }: { readonly tool: ChatToolActivity })
{
  const { t } = useTranslation("editor");
  const [open, setOpen] = useState(false);
  const failed = tool.status === "failed" || tool.status === "conflict";

  return (
    <li className="rounded-lg border bg-card/60">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-xs outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronRight aria-hidden="true" className={cn("size-3 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", open && "rotate-90")} />
          <code className="shrink-0 font-mono" translate="no">{tool.toolName}</code>
          <span className="min-w-0 flex-1 truncate text-muted-foreground">{tool.summary ?? ""}</span>
          {tool.durationMs !== null && <span className="shrink-0 tabular-nums text-muted-foreground">{t("chatLog.duration", { seconds: (tool.durationMs / 1000).toFixed(1) })}</span>}
          <span className={cn("shrink-0", failed ? "text-destructive" : "text-muted-foreground")}>{t(`chatLog.toolStatus.${tool.status}`)}</span>
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-2 px-3 pb-3">
          <Payload label={t("chatLog.input")} text={tool.input ?? null} />
          <Payload label={t("chatLog.output")} text={tool.output ?? null} />
          <Payload label={t("chatLog.detail")} text={tool.detail} tone={failed ? "error" : "plain"} />
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

function Payload({ label, text, tone = "plain" }: { readonly label?: string; readonly text: string | null; readonly tone?: "plain" | "error" })
{
  if (text === null || text.trim().length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1">
      {label !== undefined && <span className="text-[11px] font-medium text-muted-foreground">{label}</span>}
      <pre
        className={cn("max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/60 px-2.5 py-2 font-mono text-[11px] leading-relaxed", tone === "error" && "text-destructive")}
      >{text}</pre>
    </div>
  );
}

function Fold({ icon, title, detail, state, muted = false, testId, children }: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly detail?: string;
  readonly state?: "running" | "done" | "failed";
  readonly muted?: boolean;
  readonly testId?: string;
  readonly children: ReactNode;
})
{
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen} data-testid={testId}>
      <CollapsibleTrigger
        className={cn(
          "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs outline-none transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring",
          muted && "border-dashed text-muted-foreground",
        )}
      >
        <ChevronRight aria-hidden="true" className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", open && "rotate-90")} />
        {icon}
        <span className="shrink-0 font-medium">{title}</span>
        {detail !== undefined && <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">{detail}</span>}
        {state !== undefined && (
          <span
            aria-hidden="true"
            className={cn("ml-auto size-1.5 shrink-0 rounded-full", state === "running" && "animate-pulse bg-chart-4", state === "done" && "bg-chart-2", state === "failed" && "bg-destructive")}
          />
        )}
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function Time({ at }: { readonly at: string })
{
  const { i18n } = useTranslation();
  const date = new Date(at);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return <time dateTime={at} className="text-[11px] tabular-nums text-muted-foreground">{date.toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>;
}
