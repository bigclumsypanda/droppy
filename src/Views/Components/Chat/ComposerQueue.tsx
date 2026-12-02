import { CornerDownRight, Paperclip, Pencil, SendHorizontal, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { QueuedMessage } from "@/Views/Models/Chat/Queue/Interfaces/QueuedMessage";

function QueueAction({ label, onClick, children }: { readonly label: string; readonly onClick: () => void; readonly children: React.ReactNode })
{
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </button>
  );
}

export function ComposerQueue({ items, onSendNow, onEdit, onRemove }: {
  readonly items: readonly QueuedMessage[];
  readonly onSendNow: (id: string) => void;
  readonly onEdit: (id: string) => void;
  readonly onRemove: (id: string) => void;
})
{
  const { t } = useTranslation("editor");

  if (items.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={t("chat.queue.label")}
      className="flex flex-col gap-0.5 rounded-xl bg-muted/40 px-1.5 py-1 duration-200 animate-in fade-in-0 slide-in-from-bottom-1"
      data-testid="composer-queue"
    >
      <p className="px-1.5 pt-0.5 text-[11px] font-medium text-muted-foreground">{t("chat.queue.title", { count: items.length })}</p>
      <ol className="flex flex-col">
        {items.map((item) => (
          <li key={item.id} className="group flex h-7 min-w-0 items-center gap-1.5 rounded-lg pl-1.5 text-xs hover:bg-accent/50">
            <CornerDownRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate" title={item.text}>{item.text.length > 0 ? item.text : t("chat.queue.attachmentsOnly")}</span>
            {item.attachments.length > 0 && (
              <span className="flex shrink-0 items-center gap-0.5 text-muted-foreground" aria-label={t("chat.queue.attachments", { count: item.attachments.length })}>
                <Paperclip aria-hidden="true" className="size-3" />
                <span className="tabular-nums">{item.attachments.length}</span>
              </span>
            )}
            <span className="flex shrink-0 items-center opacity-70 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <QueueAction label={t("chat.queue.sendNow")} onClick={() => onSendNow(item.id)}>
                <SendHorizontal aria-hidden="true" className="size-3.5" />
              </QueueAction>
              <QueueAction label={t("chat.queue.edit")} onClick={() => onEdit(item.id)}>
                <Pencil aria-hidden="true" className="size-3.5" />
              </QueueAction>
              <QueueAction label={t("chat.queue.remove")} onClick={() => onRemove(item.id)}>
                <X aria-hidden="true" className="size-3.5" />
              </QueueAction>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
