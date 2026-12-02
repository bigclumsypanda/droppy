import { Blend, UserRound } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { CUSTOM_COMPANION_PRESET } from "@/Application/Preferences/Config/CompanionPresetConfig";
import type { CompanionPresetStore } from "@/Application/Preferences/Models/CompanionPresetStore";
import { ConfirmDialog } from "@/Views/Containers/App/ConfirmDialog";
import { useCompanionPresetEditing } from "@/Views/Hooks/Voice/useCompanionPresetEditing";
import { RAIL_PAGE_COLUMN } from "@/Views/Models/App/Config/RailPageLayout";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import type { CompanionPresetTiles } from "@/Views/Models/Voice/Interfaces/CompanionPresetTiles";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

import { CompanionBubbleSection } from "./CompanionBubbleSection";
import { CompanionLookSection } from "./CompanionLookSection";
import { CompanionOpacitySection } from "./CompanionOpacitySection";
import { CompanionPersonaSection } from "./CompanionPersonaSection";

const DEFAULT_TILE = "default";

/**
 * `bare`: only the wardrobe and its panes, for a page that has its own heading and scrolls itself (the first-run
 * setup). `presets`: the page shows and changes what the open chat wears (`chatId` null: the new chat); without it,
 * the default companion.
 */
export function DroppyPage({ settings, bare = false, live, presets }: {
  readonly settings: SpeechSettingsStore;
  readonly bare?: boolean;
  /** The preview is the same live companion as the chat's. */
  readonly live?: { readonly voice: VoiceConversation; readonly status: CompanionStatusStore } | undefined;
  readonly presets?: { readonly store: CompanionPresetStore; readonly chatId: string | null; readonly chatTitle: string; readonly report: (message: string) => void };
})
{
  const { t } = useTranslation("voice");
  const preference = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current);
  const report = (error: unknown): void => presets?.report(t("presets.failed", { message: error instanceof Error ? error.message : String(error) }));
  const chatId = presets?.chatId ?? null;
  const editing = useCompanionPresetEditing(settings, presets?.store, chatId, report);
  const worn = editing.preset;
  // Another companion starts its own name field and instructions editor.
  const wornTile = worn === editing.own ? CUSTOM_COMPANION_PRESET : (worn?.id ?? DEFAULT_TILE);
  const wornKey = `${chatId ?? "new"}:${wornTile}`;
  const wornName = worn?.persona.name ?? t("presets.default");
  const chatName = presets !== undefined && presets.chatTitle.length > 0 ? presets.chatTitle : t("presets.untitled");
  const status = chatId === null ? t("presets.newChatWears", { name: wornName }) : t("presets.chatWears", { chat: chatName, name: wornName });

  const own = editing.own;
  const ownTile = own === null ? [] : [{ id: CUSTOM_COMPANION_PRESET, label: own.persona.name, title: `${t("presets.custom")}: ${own.persona.name}`, look: own.look, selected: worn === own }];

  const tiles: CompanionPresetTiles | undefined = presets === undefined ? undefined : {
    status: (
      <div className="flex flex-col gap-1 text-sm" role="status" data-testid="preset-status">
        <p className="min-w-0 break-words">{status}</p>
        <p className="text-xs text-muted-foreground">{worn === null ? t("presets.defaultNote") : t("presets.changesNote")}</p>
      </div>
    ),
    groups: [
      {
        name: t("presets.yours"),
        tiles: [
          // Each by its companion's name; what the tile is goes in its tooltip.
          { id: DEFAULT_TILE, label: preference.name, title: `${t("presets.default")}: ${preference.name}`, look: preference.look, selected: worn === null },
          ...ownTile,
        ],
      },
      {
        name: t("presets.characters"),
        tiles: presets.store.presets.map((preset) => ({ id: preset.id, label: preset.name, look: preset.look, selected: worn?.id === preset.id && worn !== editing.own })),
      },
    ],
    onPick: (id) => editing.wear(id === DEFAULT_TILE ? null : id),
  };

  const panes = [
    {
      id: "personality",
      label: t("look.panes.personality"),
      icon: UserRound,
      content: <CompanionPersonaSection key={wornKey} name={editing.persona.name} instructions={editing.persona.instructions} onChange={editing.changePersona} />,
    },
    {
      id: "bubble",
      label: t("look.panes.bubble"),
      icon: Blend,
      content: (
        <>
          <CompanionBubbleSection
            bubble={preference.bubble}
            onChange={(bubble) => void settings.update({ bubble })}
            nameTag={preference.nameTag}
            onNameTag={(nameTag) => void settings.update({ nameTag })}
            captions={preference.captions}
            onCaptions={(captions) => void settings.update({ captions })}
          />
          <CompanionOpacitySection
            companion={preference.opacity}
            bubble={preference.bubbleOpacity}
            caption={preference.captionOpacity}
            onChange={(patch) => void settings.update(patch)}
          />
        </>
      ),
    },
  ];

  const look = (
    <>
      <CompanionLookSection
        look={editing.look}
        opacity={preference.opacity}
        bubble={preference.bubble}
        bubbleOpacity={preference.bubbleOpacity}
        panes={panes}
        presets={tiles}
        onChange={editing.changeLook}
        live={live === undefined ? undefined : { ...live, nameTagOn: preference.nameTag }}
      />
      <ConfirmDialog
        open={editing.replacing}
        title={t("presets.replaceTitle")}
        description={t("presets.replaceDescription", { name: worn?.name ?? "" })}
        confirmLabel={t("presets.replace")}
        onCancel={editing.keep}
        onConfirm={editing.replace}
      />
    </>
  );

  if (bare) {
    return look;
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className={`${RAIL_PAGE_COLUMN} flex flex-col gap-4 px-6 py-6`} data-testid="droppy-settings">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold tracking-tight">{t("look.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("look.description")}</p>
        </header>
        {look}
      </div>
    </div>
  );
}
