import { FolderOpen, Mic, MicOff, SquareTerminal } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { LauncherFeed } from "@/Application/Ports/Interfaces/LauncherFeed";
import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";
import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import { RuntimePlatform } from "@/Shared/Lib/Models/RuntimePlatform";
import { VoiceWave } from "@/Views/Components/Voice/VoiceWave";
import { cn } from "@/Views/Lib/Cn/cn";
import type { SlashCommand } from "@/Views/Models/Commands/Interfaces/SlashCommand";
import { SlashCommands } from "@/Views/Models/Commands/SlashCommands";
import { LAUNCHER_CONFIG, RECALL_STEPS } from "@/Views/Models/Launcher/Config/LauncherConfig";

/**
 * Enter asks (Shift+Enter: with a screenshot; Ctrl+Enter: in a new chat). The microphone opens as the bar comes, when
 * the user wants that, and closes as soon as they start to type.
 */
export function LauncherPage({ launcher, overlay }: { readonly launcher: LauncherPort; readonly overlay: OverlayPort })
{
  const { t } = useTranslation("voice");
  const [shown, setShown] = useState(false);
  const [feed, setFeed] = useState<LauncherFeed | null>(null);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement | null>(null);
  const asked = useRef<string[]>([]);
  const recalling = useRef(-1);
  // The user began to write since the bar came: told once, so a microphone the bar opened closes.
  const typing = useRef(false);
  // The loudness the water follows, fed many times a second: read every frame, never rendered.
  const levelRef = useRef(0);
  const level = useCallback(() => levelRef.current, []);
  const noPointer = useCallback(() => null, []);
  const [highlighted, setHighlighted] = useState(0);
  const typedCommand = /^\/([\w-]*)$/u.exec(text)?.[1];
  const offered = useMemo(() => SlashCommands.offered(feed?.commands ?? []), [feed?.commands]);
  // As many rows as the window has room for under the bar (a screen of another scale gives it less), three at most.
  const rows = Math.max(1, Math.min(LAUNCHER_CONFIG.commandRows, Math.floor((window.innerHeight - LAUNCHER_CONFIG.commandsTop) / LAUNCHER_CONFIG.commandRowHeight)));
  const suggested = typedCommand === undefined ? [] : offered.filter((command) => command.name.startsWith(typedCommand)).slice(0, rows);

  useEffect(() => {
    const visible = launcher.onLauncherShown((up) => {
      setShown(up);

      // What was typed stays until it is sent: the bar put away and brought back keeps it.
      if (up) {
        recalling.current = -1;
        typing.current = false;
      }
    });

    // Fed many times a second: the page redraws only when what it shows changed.
    const fed = launcher.onLauncherFeed((next) => {
      levelRef.current = next.level;

      setFeed((current) => {
        const same = current !== null && current.listening === next.listening && current.inputOn === next.inputOn && current.heard === next.heard && current.speaking === next.speaking
          && current.theme.className === next.theme.className && current.theme.style === next.theme.style
          && JSON.stringify(current.commands) === JSON.stringify(next.commands) && current.place.project === next.place.project && current.place.agent === next.place.agent
          && JSON.stringify(current.recalled) === JSON.stringify(next.recalled);

        return same ? current : next;
      });
    });

    return () => {
      void visible.then((unlisten) => unlisten());
      void fed.then((unlisten) => unlisten());
    };
  }, [launcher]);

  useEffect(() => {
    if (shown) {
      input.current?.focus();
    }
  }, [shown]);

  useEffect(() => {
    if (feed === null) {
      return;
    }

    document.documentElement.className = `${feed.theme.className.replace(/windowed/gu, "")} droppy-overlay`;
    // The release CSP refuses a style attribute written as markup; the CSSOM is allowed.
    document.documentElement.style.cssText = feed.theme.style;
  }, [feed?.theme.className, feed?.theme.style, feed]);

  // Shift+Enter sends a screenshot of the screen behind the bar too, even with nothing typed.
  const send = ({ screenshot, newChat }: { readonly screenshot: boolean; readonly newChat: boolean }): void => {
    const request = text.trim();

    if (request.length === 0 && !screenshot) {
      void launcher.dismissLauncher(true);

      return;
    }

    if (request.length > 0) {
      asked.current = [request, ...asked.current.filter((earlier) => earlier !== request)].slice(0, LAUNCHER_CONFIG.recalled);
    }

    setText("");
    void launcher.submitLauncher({ text: request, screenshot, newChat });
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    send({ screenshot: false, newChat: false });
  };

  const pick = (command: SlashCommand): void => {
    if (command.takesText) {
      setText(`/${command.name} `);

      return;
    }

    setText("");
    void launcher.submitLauncher({ text: `/${command.name}`, screenshot: false, newChat: false });
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const choosing = suggested[Math.min(highlighted, suggested.length - 1)];

    if (choosing !== undefined && (event.key === "Tab" || (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey))) {
      event.preventDefault();
      pick(choosing);

      return;
    }

    if (suggested.length > 0 && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      setHighlighted((current) => (current + (event.key === "ArrowDown" ? 1 : suggested.length - 1)) % suggested.length);

      return;
    }

    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send({ screenshot: event.shiftKey, newChat: event.ctrlKey || event.metaKey });

      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      void launcher.dismissLauncher(true);

      return;
    }

    const step = RECALL_STEPS.get(event.key);
    const browsing = text.length === 0 || recalling.current >= 0;
    const earlier = [...asked.current, ...(feed?.recalled ?? []).filter((prompt) => !asked.current.includes(prompt))];

    if (step === undefined || !browsing || earlier.length === 0) {
      return;
    }

    event.preventDefault();
    recalling.current = Math.max(-1, Math.min(earlier.length - 1, recalling.current + step));
    setText(recalling.current < 0 ? "" : (earlier[recalling.current] ?? ""));
  };

  // Told it went, the page empties at once: a see-through window keeps its last picture on the screen.
  if (!shown) {
    return null;
  }

  const listening = feed?.listening === true;
  const inputOn = feed?.inputOn !== false;
  const micLabel = t(listening ? "launcher.stopListening" : "launcher.listen");
  const heard = feed?.heard ?? "";
  const waving = listening && text.length === 0;
  const place = feed?.place ?? null;

  return (
    <div className="flex h-screen w-screen flex-col gap-2 px-5 pt-3 select-none" data-testid="launcher">
      <form
        onSubmit={submit}
        className="droppy-glass droppy-glass-thick relative flex h-16 shrink-0 items-center gap-3 overflow-hidden rounded-2xl border px-3 focus-within:ring-2 focus-within:ring-ring/50 motion-safe:duration-150 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95"
        data-waving={waving}
      >
        <VoiceWave active={waving} agent={feed?.speaking === true} level={level} pointer={noPointer} className="pointer-events-none absolute inset-0 size-full" />
        <button
          type="button"
          className={cn(
            "relative grid size-10 shrink-0 place-items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40",
            listening ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
          aria-pressed={listening}
          aria-label={t(listening ? "launcher.stopListening" : "launcher.listen")}
          title={inputOn ? micLabel : t("mic.offHint")}
          disabled={!inputOn}
          onClick={() => {
            void overlay.askMainWindow("press");
            input.current?.focus();
          }}
        >
          {listening ? <Mic aria-hidden="true" className="size-5 motion-safe:animate-pulse" /> : <MicOff aria-hidden="true" className="size-5" />}
        </button>
        <div className="relative h-full min-w-0 flex-1">
          {waving && (
            <span className="pointer-events-none absolute inset-0 flex items-center truncate text-lg text-foreground" aria-hidden="true">
              {heard.length > 0 ? heard : <span className="text-muted-foreground">{t("launcher.listening")}</span>}
            </span>
          )}
          <input
            ref={input}
            value={text}
            onChange={(event) => {
              recalling.current = -1;
              setHighlighted(0);
              setText(event.target.value);

              if (!typing.current && event.target.value.trim().length > 0) {
                typing.current = true;
                launcher.tellLauncherTyping();
              }
            }}
            onKeyDown={keyDown}
            placeholder={waving ? "" : t("launcher.placeholder")}
            aria-label={t("launcher.label")}
            name="request"
            role="combobox"
            aria-expanded={suggested.length > 0}
            aria-controls="launcher-commands"
            aria-autocomplete="list"
            aria-activedescendant={suggested.length > 0 ? `launcher-command-${suggested[Math.min(highlighted, suggested.length - 1)]?.name ?? ""}` : undefined}
            autoComplete="off"
            spellCheck={false}
            className="relative size-full bg-transparent text-lg text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
        {place !== null && (place.project !== null || place.agent !== null) && (
          <span className="relative flex max-w-[45%] min-w-0 shrink items-center gap-1.5 text-xs font-medium text-muted-foreground" data-testid="launcher-place">
            {place.project !== null && (
              <span className="flex min-w-0 items-center gap-1 rounded-full bg-muted/70 px-2 py-1" title={t("launcher.project", { name: place.project })}>
                <FolderOpen aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate">{place.project}</span>
              </span>
            )}
            {place.agent !== null && (
              <span className="flex min-w-0 items-center gap-1 rounded-full bg-primary/15 px-2 py-1 text-foreground" title={t("launcher.acp", { agent: place.agent })}>
                <SquareTerminal aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">{place.agent}</span>
                <span className="shrink-0 text-[10px] tracking-wide text-muted-foreground">{t("launcher.acpBadge")}</span>
              </span>
            )}
          </span>
        )}
        <span className="relative hidden shrink-0 items-center gap-1.5 text-xs text-muted-foreground sm:flex" aria-hidden="true">
          <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans">{t("launcher.enterKey")}</kbd>
          <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans">{t("launcher.escapeKey")}</kbd>
        </span>
      </form>
      {suggested.length > 0 && (
        <ul
          className="droppy-glass droppy-glass-thick self-stretch overflow-hidden rounded-xl border p-1"
          role="listbox"
          id="launcher-commands"
          aria-label={t("commands.label")}
          data-testid="launcher-commands"
        >
          {suggested.map((command, index) => (
            <li
              key={command.name}
              id={`launcher-command-${command.name}`}
              role="option"
              aria-selected={index === highlighted}
              className={cn("flex h-[26px] cursor-default items-center gap-2 rounded-lg px-2 text-sm", index === highlighted && "bg-accent text-accent-foreground")}
              onMouseEnter={() => setHighlighted(index)}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(command);
                input.current?.focus();
              }}
            >
              <command.icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="shrink-0 font-mono font-medium">/{command.name}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{command.description ?? t(`commands.${command.name}`)}</span>
            </li>
          ))}
        </ul>
      )}
      {suggested.length === 0 && (
        <p className="droppy-glass droppy-glass-thick line-clamp-2 self-stretch rounded-xl border px-3 py-1.5 text-center text-sm break-words text-muted-foreground">
          {t(RuntimePlatform.isMac() ? "launcher.hintMac" : "launcher.hint")}
        </p>
      )}
      {/* What is heard, for a screen reader: on the screen it is written over the water. */}
      <p aria-live="polite" className="sr-only">{waving ? heard : ""}</p>
    </div>
  );
}
