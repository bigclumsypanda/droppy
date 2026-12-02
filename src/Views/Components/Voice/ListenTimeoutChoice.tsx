import { Infinity as Never, Timer } from "lucide-react";
import { useTranslation } from "react-i18next";

import { LISTEN_TIMEOUT_MINUTES } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { ChoiceGroup } from "@/Views/Components/App/ChoiceGroup";

export function ListenTimeoutChoice({ value, onChange }: { readonly value: number; readonly onChange: (minutes: number) => void })
{
  const { t } = useTranslation("voice");

  return (
    <ChoiceGroup
      label={t("settings.listenTimeout")}
      value={String(value)}
      onChange={(minutes) => onChange(Number(minutes))}
      options={LISTEN_TIMEOUT_MINUTES.map((minutes) => ({
        value: String(minutes),
        icon: minutes === 0 ? Never : Timer,
        label: minutes === 0 ? t("settings.listenTimeoutNever") : t("settings.listenTimeoutShort", { count: minutes }),
        title: minutes === 0 ? t("settings.listenTimeoutNever") : t("settings.listenTimeoutMinutes", { count: minutes }),
      }))}
      testId="listen-timeout"
    />
  );
}
