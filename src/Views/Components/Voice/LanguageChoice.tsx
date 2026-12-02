import { WandSparkles } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { DETECT_LANGUAGE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { ChoiceGroup } from "@/Views/Components/App/ChoiceGroup";

/** Detect first, then every language the recognizer can be told, each by its code and its name in the interface's. */
export function LanguageChoice({ languages, value, onChange }: { readonly languages: readonly string[]; readonly value: string; readonly onChange: (language: string) => void })
{
  const { t, i18n } = useTranslation("voice");
  const names = useMemo(() => new Intl.DisplayNames([i18n.language], { type: "language" }), [i18n.language]);
  const known = value === DETECT_LANGUAGE || languages.includes(value);

  return (
    <ChoiceGroup
      label={t("settings.language")}
      size="compact"
      value={known ? value : DETECT_LANGUAGE}
      onChange={onChange}
      options={[
        { value: DETECT_LANGUAGE, icon: WandSparkles, label: t("settings.languageAutoShort"), title: t("settings.languageAuto") },
        ...languages.map((language) => ({ value: language, icon: language, label: names.of(language) ?? language })),
      ]}
      testId="recognition-language"
    />
  );
}
