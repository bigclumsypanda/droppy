import { ComposerPrimitive, type Unstable_SlashCommand, type Unstable_TriggerItem, unstable_useSlashCommandAdapter, useAui } from "@assistant-ui/react";
import { useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";

import type { SlashCommand } from "@/Views/Models/Commands/Interfaces/SlashCommand";
import { SlashCommands } from "@/Views/Models/Commands/SlashCommands";
import { SlashCommandsContext } from "@/Views/Models/Commands/SlashCommandsContext";

export function AssistantChatCommands()
{
  const { t } = useTranslation("voice");
  const aui = useAui();
  const offer = useContext(SlashCommandsContext);

  const commands = useMemo((): readonly Unstable_SlashCommand[] =>
    (offer?.offered ?? []).map((command) => ({
      id: command.name,
      label: `/${command.name}`,
      description: command.description ?? t(`commands.${command.name}`),
      icon: command.name,
      execute: () => {
        if (command.kind === "new") {
          offer?.commands.newChat();

          return;
        }

        // Called before the trigger's text is gone: what is left is read once it is.
        window.setTimeout(() => {
          if (command.kind === "compact") {
            aui.composer.setText(`/${command.name}`);
            void aui.composer.send();

            return;
          }

          const rest = aui.composer.getState().text.trim();

          aui.composer.setText(`/${command.name} ${rest}`.trimEnd() + " ");
        }, 0);
      },
    })), [aui, offer, t]);

  const slash = unstable_useSlashCommandAdapter({ commands, removeOnExecute: true });

  // What was typed names a command first: /re is /review before a command whose words mention it.
  const adapter = useMemo(() => ({
    ...slash.adapter,
    search: (query: string) => SlashCommands.ranked(slash.adapter.search?.(query) ?? [], query),
  }), [slash.adapter]);

  if (offer === null) {
    return null;
  }

  return (
    <ComposerPrimitive.Unstable_TriggerPopover char="/" adapter={adapter} matcher={(text, _char, cursor) => SlashCommands.typedAtStart(text, cursor)}>
      <ComposerPrimitive.Unstable_TriggerPopover.Action onExecute={slash.action.onExecute} removeOnExecute={slash.action.removeOnExecute} />
      <ComposerPrimitive.Unstable_TriggerPopoverItems>
        {(items) => <CommandSuggestions items={items} offered={offer.offered} />}
      </ComposerPrimitive.Unstable_TriggerPopoverItems>
    </ComposerPrimitive.Unstable_TriggerPopover>
  );
}

function CommandSuggestions({ items, offered }: { readonly items: readonly Unstable_TriggerItem[]; readonly offered: readonly SlashCommand[] })
{
  const { t } = useTranslation("voice");

  return (
    <div
      role="listbox"
      aria-label={t("commands.label")}
      // Like the mentions' drawer: its lower edge tucks under the composer, so it slides out from behind the input.
      className="absolute inset-x-2 bottom-full z-0 -mb-4 max-h-80 overflow-y-auto rounded-t-xl border border-b-0 bg-popover px-1 pt-1 pb-5 text-popover-foreground shadow-[0_-8px_20px_-12px_rgb(0_0_0/0.25)] duration-200 ease-out animate-in fade-in-0 slide-in-from-bottom-4"
      data-testid="command-suggestions"
    >
      {items.map((item, index) => {
        const Icon = offered.find((command) => command.name === item.id)?.icon;

        return (
          <ComposerPrimitive.Unstable_TriggerPopoverItem
            key={item.id}
            item={item}
            index={index}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-xs outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
          >
            {Icon !== undefined && <Icon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
            <span className="shrink-0 font-mono font-medium">/{item.id}</span>
            <span className="min-w-0 flex-1 truncate text-start text-muted-foreground">{item.description}</span>
          </ComposerPrimitive.Unstable_TriggerPopoverItem>
        );
      })}
    </div>
  );
}
