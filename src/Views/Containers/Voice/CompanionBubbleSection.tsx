import { MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

import { COMPANION_BUBBLES } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Switch } from "@/Views/Components/Ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";

export function CompanionBubbleSection({ bubble, onChange, nameTag, onNameTag, captions, onCaptions }: {
  readonly bubble: CompanionBubble;
  readonly onChange: (bubble: CompanionBubble) => void;
  readonly nameTag: boolean;
  readonly onNameTag: (shown: boolean) => void;
  readonly captions: boolean;
  readonly onCaptions: (shown: boolean) => void;
})
{
  const { t } = useTranslation("voice");

  return (
    <PageSection icon={MessageCircle} title={t("persona.bubbleTitle")} description={t("persona.bubbleDescription")}>
      <ToggleGroup
        size="sm"
        type="single"
        variant="outline"
        value={bubble}
        aria-label={t("persona.bubbleTitle")}
        className="w-fit"
        onValueChange={(value) => {
          const chosen = COMPANION_BUBBLES.find((look) => look === value);

          if (chosen !== undefined) {
            onChange(chosen);
          }
        }}
      >
        {COMPANION_BUBBLES.map((look) => (
          <ToggleGroupItem key={look} value={look} className="h-8 px-3 text-xs" data-testid={`bubble-${look}`}>
            {t(`persona.bubbles.${look}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <label className="flex w-fit items-center gap-3 text-sm">
        <Switch checked={nameTag} onCheckedChange={onNameTag} data-testid="nameTag-switch" />
        <span className="flex flex-col">
          <span>{t("persona.nameTagTitle")}</span>
          <span className="text-xs text-muted-foreground">{t("persona.nameTagDescription")}</span>
        </span>
      </label>
      <label className="flex w-fit items-center gap-3 text-sm">
        <Switch checked={captions} onCheckedChange={onCaptions} data-testid="captions-switch" />
        <span className="flex flex-col">
          <span>{t("persona.captionsTitle")}</span>
          <span className="text-xs text-muted-foreground">{t("persona.captionsDescription")}</span>
        </span>
      </label>
    </PageSection>
  );
}
