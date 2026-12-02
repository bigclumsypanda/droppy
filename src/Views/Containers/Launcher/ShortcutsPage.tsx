import { Keyboard, MessageSquareText, Plus } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { NEW_PROMPT_TRIGGER, PROMPT_SHORTCUT_LIMITS } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import type { LauncherPreference } from "@/Application/Preferences/Interfaces/LauncherPreference";
import type { PromptShortcut } from "@/Application/Preferences/Interfaces/PromptShortcut";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";
import { ConfirmDialog } from "@/Views/Containers/App/ConfirmDialog";
import { useTriggerClash } from "@/Views/Hooks/Launcher/useTriggerClash";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

import { HotkeysSection } from "./HotkeysSection";
import { PromptShortcutCard } from "./PromptShortcutCard";

export function ShortcutsPage({ settings }: { readonly settings: SpeechSettingsStore })
{
  const { t } = useTranslation("voice");
  const launcher = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current.launcher);
  const [removing, setRemoving] = useState<PromptShortcut | null>(null);
  const clash = useTriggerClash(launcher);

  const change = (patch: Partial<LauncherPreference>): void => {
    void settings.update({ launcher: { ...settings.current.launcher, ...patch } });
  };

  const changePrompt = (id: string, patch: Partial<PromptShortcut>): void => {
    change({ prompts: settings.current.launcher.prompts.map((prompt) => (prompt.id === id ? { ...prompt, ...patch } : prompt)) });
  };

  return (
    <WorkspacePage layout="sections" header={{ title: t("shortcuts.title"), description: t("summon.hotkeysDescription"), icon: Keyboard }} testId="shortcuts-page">
      <HotkeysSection launcher={launcher} clash={clash} onChange={change} />
      <PageSection
        icon={MessageSquareText}
        title={t("shortcuts.promptsTitle")}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={launcher.prompts.length >= PROMPT_SHORTCUT_LIMITS.count}
            onClick={() => change({ prompts: [...launcher.prompts, { ...NEW_PROMPT_TRIGGER, id: crypto.randomUUID(), prompt: "", screenshot: false, enabled: true }] })}
          >
            <Plus aria-hidden="true" className="size-3.5" />
            {t("shortcuts.add")}
          </Button>
        }
      >
        {launcher.prompts.length === 0 && <p className="text-sm text-muted-foreground">{t("shortcuts.empty")}</p>}
        <div className="flex flex-col gap-3">
          {launcher.prompts.map((prompt) => (
            <PromptShortcutCard
              key={prompt.id}
              prompt={prompt}
              clash={clash(`prompt:${prompt.id}`)}
              onChange={(patch) => changePrompt(prompt.id, patch)}
              onRemove={() => setRemoving(prompt)}
            />
          ))}
        </div>
      </PageSection>
      <ConfirmDialog
        open={removing !== null}
        title={t("shortcuts.removeTitle")}
        description={t("shortcuts.removeDescription")}
        confirmLabel={t("shortcuts.remove")}
        onConfirm={() => {
          change({ prompts: launcher.prompts.filter((prompt) => prompt.id !== removing?.id) });
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </WorkspacePage>
  );
}
