import { Archive, ChevronRight, FolderOpen, FolderPlus, MoreHorizontal, Pencil, Search, Settings2, SquarePen, Trash2 } from "lucide-react";
import { type CSSProperties, type MouseEvent, type PointerEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { ScopedChatSession } from "@/Application/Chat/Interfaces/ScopedChatSession";
import { ChatTitleNamer } from "@/Application/Chat/Messages/ChatTitleNamer";
import type { ProjectSummary } from "@/Application/Projects/Library/Interfaces/ProjectSummary";
import { Button } from "@/Views/Components/Ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/Views/Components/Ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/Views/Components/Ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/Views/Components/Ui/input-group";
import { ScrollArea } from "@/Views/Components/Ui/scroll-area";
import { useClosingDraft } from "@/Views/Hooks/App/useClosingDraft";
import { useElementHeight } from "@/Views/Hooks/App/useElementHeight";
import { useProjectOrderDrag } from "@/Views/Hooks/App/useProjectOrderDrag";
import { useSidebarChatsShare } from "@/Views/Hooks/App/useSidebarChatsShare";
import { useTypedTitle } from "@/Views/Hooks/Chat/useTypedTitle";
import { cn } from "@/Views/Lib/Cn/cn";

import { ChatSidebarSearch } from "./ChatSidebarSearch";
import { ConfirmDialog } from "./ConfirmDialog";
import { NameDialog } from "./NameDialog";
import { SidebarSplitHandle } from "./SidebarSplitHandle";

/** The "Chats" heading's height (`h-9`). */
const CHATS_HEADING_HEIGHT = 36;

export interface DraftText
{
  readonly get: () => string;
  readonly subscribe: (listener: () => void) => () => void;
}

const NO_DRAFT: DraftText = { get: () => "", subscribe: () => () => undefined };

export interface ChatSidebarProps
{
  readonly projects: readonly ProjectSummary[];
  readonly chats: ReadonlyMap<string, readonly ScopedChatSession[]>;
  readonly activeProjectId: string | null;
  readonly activeChatId: string | null;
  readonly draftText?: DraftText;
  readonly onOpenChat: (projectId: string, chatId: string) => void;
  readonly onNewChat: (projectId: string) => void;
  readonly onNewProject: () => void;
  readonly onRevealProject: (projectId: string) => void;
  readonly onReorderProjects: (projectIds: readonly string[]) => void;
  readonly onRenameProject: (projectId: string, name: string) => void;
  readonly onDeleteProject: (projectId: string) => void;
  readonly onOpenProjectSettings: (projectId: string) => void;
  readonly onRenameChat: (projectId: string, chatId: string, title: string) => void;
  readonly onArchiveChat: (projectId: string, chatId: string) => void;
  readonly onDeleteChat: (projectId: string, chatId: string) => void;
  /** Droppy is working in the chat on screen: the others wait until it is done. */
  readonly busy?: boolean;
}

type PendingDialog = { readonly kind: "renameProject"; readonly project: ProjectSummary } | { readonly kind: "deleteProject"; readonly project: ProjectSummary } | {
  readonly kind: "renameChat";
  readonly projectId: string;
  readonly chat: ScopedChatSession;
} | { readonly kind: "deleteChat"; readonly projectId: string; readonly chat: ScopedChatSession };

/**
 * A new chat, not yet written in, is marked where it will be kept: a blank row atop its list (`DraftRow`), which its
 * own row replaces once it has a title.
 */
export function ChatSidebar(properties: ChatSidebarProps)
{
  const { t } = useTranslation("app");
  const { projects, chats, activeProjectId, activeChatId } = properties;
  const busy = properties.busy === true;
  // A closed dialog keeps its content while it fades out, so its text never flashes empty.
  const [{ dialog, open }, setDialogState] = useState<{ readonly dialog: PendingDialog | null; readonly open: boolean }>({ dialog: null, open: false });
  const setDialog = (next: PendingDialog): void => setDialogState({ dialog: next, open: true });
  const close = (): void => setDialogState((current) => ({ ...current, open: false }));
  const [query, setQuery] = useState("");
  const home = projects.find((project) => project.home) ?? null;
  const folders = projects.filter((project) => !project.home);
  const found = useMemo(() => ChatSidebarSearch.find(query, projects, chats), [chats, projects, query]);
  // The chat on screen is new while its list does not hold it yet, or holds it as it was made, before its first
  // request named it: it is marked in the list it goes to, in its own row's place.
  const opened = activeProjectId === null ? undefined : (chats.get(activeProjectId) ?? []).find((chat) => chat.id === activeChatId);
  const draftIn = activeProjectId !== null && (opened === undefined || unwritten(opened)) ? activeProjectId : null;
  // Left for another chat while still empty, the new chat's row folds away instead of vanishing.
  const closingIn = useClosingDraft(draftIn, activeChatId);
  const shown = (scope: string): readonly ScopedChatSession[] => (chats.get(scope) ?? []).filter((chat) => !(draftIn === scope && chat.id === activeChatId));
  const folderIds = useMemo(() => folders.map((project) => project.id), [folders]);
  const drag = useProjectOrderDrag(folderIds, properties.onReorderProjects);
  const body = useRef<HTMLDivElement>(null);
  const bodyHeight = useElementHeight(body);
  const chatsShare = useSidebarChatsShare();
  // The list's own most: the share of the sidebar below its search, less the "Chats" heading above the list.
  const chatsMost = bodyHeight === null ? `${chatsShare.share}vh` : `${Math.max(0, bodyHeight * chatsShare.share / 100 - CHATS_HEADING_HEIGHT)}px`;

  return (
    <aside className="relative flex h-full w-full flex-col bg-sidebar/40" aria-label={t("sidebar.label")} data-testid="chat-sidebar" data-busy={busy}>
      {/* Over the New chat row, taking no room of its own: nothing below moves when it comes and goes. */}
      {busy && (
        <p
          role="status"
          title={t("sidebar.busyHint")}
          className="pointer-events-auto absolute top-5 right-4 z-10 flex items-center gap-1.5 text-[11px] text-muted-foreground duration-200 animate-in fade-in-0"
          data-testid="sidebar-busy"
        >
          <span aria-hidden="true" className="size-1.5 shrink-0 animate-pulse rounded-full bg-chart-4 motion-reduce:animate-none" />
          {t("sidebar.busy")}
        </p>
      )}
      <div className={cn("flex min-h-0 flex-1 flex-col transition-opacity duration-200", busy && "opacity-60")} inert={busy}>
        <div className="flex flex-col gap-1 px-2 pt-3 pb-2">
          <Button
            type="button"
            variant="ghost"
            className="h-9 justify-start gap-2 px-2.5 text-sm"
            disabled={home === null}
            onClick={() => home !== null && properties.onNewChat(home.id)}
            data-testid="sidebar-new-chat"
          >
            <SquarePen aria-hidden="true" className="size-4" />
            {t("sidebar.newChat")}
          </Button>
          <InputGroup className="h-8">
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={query}
              placeholder={t("sidebar.search")}
              aria-label={t("sidebar.search")}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setQuery("");
                }
              }}
              data-testid="sidebar-search"
            />
          </InputGroup>
        </div>
        {found !== null && (
          <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:!block">
            <ul className="flex flex-col gap-0.5 px-2 pb-3" aria-label={t("sidebar.searchResults")}>
              {found.length === 0 && <li className="px-2 py-1 text-xs text-muted-foreground">{t("sidebar.noMatches")}</li>}
              {found.map(({ chat, project }) => (
                <li key={chat.id}>
                  <button
                    type="button"
                    className={cn(
                      "flex w-full min-w-0 flex-col rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                      chat.id === activeChatId && "bg-accent",
                    )}
                    onClick={() => properties.onOpenChat(project.id, chat.id)}
                  >
                    <span className="truncate">{chat.title.length === 0 ? t("sidebar.untitledChat") : chat.title}</span>
                    <span className="truncate text-xs text-muted-foreground">{project.home ? t("sidebar.chats") : project.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
        <div ref={body} className={cn("flex min-h-0 flex-1 flex-col", found !== null && "hidden")}>
          {home !== null && (
            <section aria-labelledby="sidebar-chats" className="flex shrink-0 flex-col">
              <SidebarHeading id="sidebar-chats" title={t("sidebar.chats")} />
              {/* The chats take what they need up to the share the user dragged, then scroll; the projects keep the rest. */}
              <ScrollArea
                className="[&_[data-slot=scroll-area-viewport]]:max-h-(--chats-most) [&_[data-slot=scroll-area-viewport]>div]:!block"
                style={{ "--chats-most": chatsMost } as CSSProperties}
              >
                <ul className="flex flex-col gap-0.5 px-2 pb-2">
                  {draftIn === home.id && <DraftRow text={properties.draftText} />}
                  {closingIn === home.id && <DraftRow text={properties.draftText} closing />}
                  {draftIn !== home.id && shown(home.id).length === 0 && <li className="px-2 py-1 text-xs text-muted-foreground">{t("sidebar.noChats")}</li>}
                  {shown(home.id).map((chat) => (
                    <ChatRow
                      key={chat.id}
                      chat={chat}
                      active={home.id === activeProjectId && chat.id === activeChatId}
                      onOpen={() => properties.onOpenChat(home.id, chat.id)}
                      onRename={() => setDialog({ kind: "renameChat", projectId: home.id, chat })}
                      onArchive={() => properties.onArchiveChat(home.id, chat.id)}
                      onDelete={() => setDialog({ kind: "deleteChat", projectId: home.id, chat })}
                    />
                  ))}
                </ul>
              </ScrollArea>
            </section>
          )}
          {home !== null && <SidebarSplitHandle share={chatsShare.share} height={bodyHeight} label={t("sidebar.chatsHeight")} onPreview={chatsShare.preview} onCommit={chatsShare.commit} />}
          <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:!block">
            <section aria-labelledby="sidebar-projects" className="pt-1">
              <SidebarHeading
                id="sidebar-projects"
                title={t("sidebar.projects")}
                action={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={t("sidebar.newProject")}
                    title={t("sidebar.newProject")}
                    onClick={properties.onNewProject}
                    data-testid="sidebar-new-project"
                  >
                    <FolderPlus aria-hidden="true" className="size-4" />
                  </Button>
                }
              />
              <ul className="flex flex-col gap-1 px-2 pb-3">
                {folders.length === 0 && <li className="px-2 py-1 text-xs text-muted-foreground">{t("sidebar.noProjects")}</li>}
                {folders.map((project, index) => (
                  <ProjectGroup
                    key={project.id}
                    project={project}
                    chats={shown(project.id)}
                    active={project.id === activeProjectId}
                    activeChatId={project.id === activeProjectId ? activeChatId : null}
                    draft={draftIn === project.id}
                    closing={closingIn === project.id}
                    draftText={properties.draftText}
                    dragging={drag.dragging === project.id}
                    dropBefore={drag.dragging !== null && drag.target === index}
                    dropAfter={drag.dragging !== null && index === folders.length - 1 && drag.target === folders.length}
                    onPressRow={(event) => drag.start(project.id, event)}
                    onClickRow={drag.swallowClick}
                    onOpenChat={(chatId) => properties.onOpenChat(project.id, chatId)}
                    onNewChat={() => properties.onNewChat(project.id)}
                    onSettings={() => properties.onOpenProjectSettings(project.id)}
                    onReveal={() => properties.onRevealProject(project.id)}
                    onRename={() => setDialog({ kind: "renameProject", project })}
                    onDelete={() => setDialog({ kind: "deleteProject", project })}
                    onRenameChat={(chat) => setDialog({ kind: "renameChat", projectId: project.id, chat })}
                    onArchiveChat={(chat) => properties.onArchiveChat(project.id, chat.id)}
                    onDeleteChat={(chat) => setDialog({ kind: "deleteChat", projectId: project.id, chat })}
                    canDelete
                  />
                ))}
              </ul>
            </section>
          </ScrollArea>
        </div>
        <NameDialog
          open={open && dialog?.kind === "renameProject"}
          title={t("sidebar.renameProject")}
          label={t("sidebar.projectName")}
          initial={dialog?.kind === "renameProject" ? dialog.project.name : ""}
          confirmLabel={t("sidebar.rename")}
          onConfirm={(name) => {
            if (dialog?.kind === "renameProject") {
              properties.onRenameProject(dialog.project.id, name);
            }

            close();
          }}
          onCancel={close}
        />
        <NameDialog
          open={open && dialog?.kind === "renameChat"}
          title={t("sidebar.renameChat")}
          label={t("sidebar.chatTitle")}
          initial={dialog?.kind === "renameChat" ? dialog.chat.title : ""}
          confirmLabel={t("sidebar.rename")}
          onConfirm={(title) => {
            if (dialog?.kind === "renameChat") {
              properties.onRenameChat(dialog.projectId, dialog.chat.id, title);
            }

            close();
          }}
          onCancel={close}
        />
        <ConfirmDialog
          open={open && dialog?.kind === "deleteProject"}
          title={t("sidebar.deleteProjectTitle", { name: dialog?.kind === "deleteProject" ? dialog.project.name : "" })}
          description={t("sidebar.deleteProjectDescription")}
          confirmLabel={t("sidebar.delete")}
          onConfirm={() => {
            if (dialog?.kind === "deleteProject") {
              properties.onDeleteProject(dialog.project.id);
            }

            close();
          }}
          onCancel={close}
        />
        <ConfirmDialog
          open={open && dialog?.kind === "deleteChat"}
          title={t("sidebar.deleteChatTitle", { title: dialog?.kind === "deleteChat" ? dialog.chat.title : "" })}
          description={t("sidebar.deleteChatDescription")}
          confirmLabel={t("sidebar.delete")}
          onConfirm={() => {
            if (dialog?.kind === "deleteChat") {
              properties.onDeleteChat(dialog.projectId, dialog.chat.id);
            }

            close();
          }}
          onCancel={close}
        />
      </div>
    </aside>
  );
}

function ProjectGroup(properties: {
  readonly project: ProjectSummary;
  readonly chats: readonly ScopedChatSession[];
  readonly active: boolean;
  readonly activeChatId: string | null;
  readonly draft: boolean;
  readonly closing: boolean;
  readonly draftText: DraftText | undefined;
  readonly canDelete: boolean;
  readonly onOpenChat: (chatId: string) => void;
  readonly onNewChat: () => void;
  readonly onSettings: () => void;
  readonly onReveal: () => void;
  readonly dragging: boolean;
  readonly dropBefore: boolean;
  readonly dropAfter: boolean;
  readonly onPressRow: (event: PointerEvent) => void;
  readonly onClickRow: (event: MouseEvent) => void;
  readonly onRename: () => void;
  readonly onDelete: () => void;
  readonly onRenameChat: (chat: ScopedChatSession) => void;
  readonly onArchiveChat: (chat: ScopedChatSession) => void;
  readonly onDeleteChat: (chat: ScopedChatSession) => void;
})
{
  const { t } = useTranslation("app");
  const { project, chats } = properties;
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (properties.draft) {
      setOpen(true);
    }
  }, [properties.draft]);

  return (
    <li
      className={cn(
        "relative duration-300 animate-in fade-in-0 slide-in-from-left-2",
        properties.dragging && "opacity-50",
        properties.dropBefore && "before:absolute before:inset-x-2 before:-top-0.5 before:h-0.5 before:rounded-full before:bg-primary",
        properties.dropAfter && "after:absolute after:inset-x-2 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary",
      )}
      data-project-row
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <div
          className={cn("group/project flex h-8 cursor-grab items-center gap-1 rounded-md pr-1 active:cursor-grabbing", properties.active && "text-foreground")}
          onPointerDown={properties.onPressRow}
          onClickCapture={properties.onClickRow}
        >
          <CollapsibleTrigger className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 text-left text-sm font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronRight aria-hidden="true" className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-90")} />
            <span className="truncate" title={project.folder ?? project.name}>{project.name}</span>
          </CollapsibleTrigger>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 opacity-0 transition-opacity group-hover/project:opacity-100 focus-visible:opacity-100"
            aria-label={t("sidebar.newChatIn", { name: project.name })}
            title={t("sidebar.newChat")}
            onClick={properties.onNewChat}
          >
            <SquarePen aria-hidden="true" className="size-3.5" />
          </Button>
          {!project.home && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={t("sidebar.projectActions", { name: project.name })}>
                  <MoreHorizontal aria-hidden="true" className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={properties.onSettings}>
                  <Settings2 aria-hidden="true" />
                  {t("sidebar.projectSettings")}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={project.folder === null} onSelect={properties.onReveal}>
                  <FolderOpen aria-hidden="true" />
                  {t("sidebar.openFolder")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={properties.onRename}>
                  <Pencil aria-hidden="true" />
                  {t("sidebar.rename")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" disabled={!properties.canDelete} onSelect={properties.onDelete}>
                  <Trash2 aria-hidden="true" />
                  {t("sidebar.delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <CollapsibleContent>
          <ul className="ml-3 flex flex-col gap-0.5 border-l pl-2 pt-0.5">
            {properties.closing && <DraftRow text={properties.draftText} closing />}
            {properties.draft ? <DraftRow text={properties.draftText} /> : chats.length === 0 && <li className="px-2 py-1 text-xs text-muted-foreground">{t("sidebar.noChats")}</li>}
            {chats.map((chat) => (
              <ChatRow
                key={chat.id}
                chat={chat}
                active={chat.id === properties.activeChatId}
                onOpen={() => properties.onOpenChat(chat.id)}
                onRename={() => properties.onRenameChat(chat)}
                onArchive={() => properties.onArchiveChat(chat)}
                onDelete={() => properties.onDeleteChat(chat)}
              />
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

function ChatRow(properties: {
  readonly chat: ScopedChatSession;
  readonly active: boolean;
  readonly onOpen: () => void;
  readonly onRename: () => void;
  readonly onArchive: () => void;
  readonly onDelete: () => void;
})
{
  const { t } = useTranslation("app");
  const title = properties.chat.title.length === 0 ? t("sidebar.untitledChat") : properties.chat.title;
  const typed = useTypedTitle(title, properties.chat.titled === true);
  // The open chat's row replaces the new chat's row it was: it is there already, so it does not come in.
  const [comesIn] = useState(!properties.active);

  return (
    <li
      className={cn(
        // The highlight leaves a chat no longer open at once, so it never trails behind.
        "group/chat flex h-8 items-center rounded-md text-sm text-foreground/80 hover:bg-accent hover:text-foreground hover:transition-colors hover:duration-150",
        comesIn && "animate-in fade-in-0 slide-in-from-left-1 motion-reduce:animate-none",
        properties.active && "bg-accent font-medium text-foreground",
      )}
      data-active={properties.active || undefined}
    >
      <button
        type="button"
        className="flex h-full min-w-0 flex-1 items-center rounded-md px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-current={properties.active ? "page" : undefined}
        aria-label={typed.typing ? title : undefined}
        onClick={properties.onOpen}
      >
        <span className="truncate" title={title}>{typed.text}</span>
        {typed.typing && <span aria-hidden="true" className="ml-px h-3.5 w-px shrink-0 bg-foreground/70" data-testid="sidebar-title-caret" />}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 opacity-0 transition-opacity group-hover/chat:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
            aria-label={t("sidebar.chatActions", { title })}
          >
            <MoreHorizontal aria-hidden="true" className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={properties.onRename}>
            <Pencil aria-hidden="true" />
            {t("sidebar.rename")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={properties.onArchive}>
            <Archive aria-hidden="true" />
            {t("sidebar.archive")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={properties.onDelete}>
            <Trash2 aria-hidden="true" />
            {t("sidebar.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function DraftRow({ text, closing = false }: { readonly text: DraftText | undefined; readonly closing?: boolean })
{
  const { t } = useTranslation("app");
  const written = useSyncExternalStore(text?.subscribe ?? NO_DRAFT.subscribe, text?.get ?? NO_DRAFT.get);
  const title = ChatTitleNamer.plain(written);

  return (
    <li
      aria-current={closing ? undefined : "page"}
      aria-hidden={closing || undefined}
      className={cn("flex h-8 shrink-0 items-center gap-2 rounded-md bg-accent px-2 text-foreground", closing ? "droppy-row-close" : "droppy-row-open")}
      data-testid={closing ? "sidebar-draft-closing" : "sidebar-draft-chat"}
    >
      <SquarePen aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      {title.length === 0 ? <span aria-hidden="true" className="h-1.5 w-16 rounded-full bg-foreground/15" /> : <span aria-hidden="true" className="min-w-0 truncate text-sm font-medium">{title}</span>}
      <span className="sr-only">{t("sidebar.newChat")}</span>
    </li>
  );
}

/** No request has named it yet: its title is still the sequence label ("Chat 3"). */
function unwritten(chat: ScopedChatSession): boolean
{
  return chat.placeholder === true;
}

function SidebarHeading({ id, title, action }: { readonly id: string; readonly title: string; readonly action?: React.ReactNode })
{
  return (
    <div className="flex h-9 items-center justify-between px-4">
      <h2 id={id} className="text-xs font-medium text-muted-foreground">{title}</h2>
      {action}
    </div>
  );
}
