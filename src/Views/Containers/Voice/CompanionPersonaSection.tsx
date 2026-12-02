import { NotebookPen, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { DEFAULT_SPEECH_PREFERENCE, PERSONA_LIMITS } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { PageSection } from "@/Views/Components/App/PageSection";
import { CodeEditor } from "@/Views/Components/Editor/CodeEditor";
import { Input } from "@/Views/Components/Ui/input";

/** Milliseconds after the last key, so a stored setting is not written per key. */
const KEEP_AFTER_MS = 600;

export function CompanionPersonaSection({ name, instructions, onChange }: {
  readonly name: string;
  readonly instructions: string;
  readonly onChange: (patch: { readonly name?: string; readonly instructions?: string }) => void;
})
{
  const { t } = useTranslation("voice");
  const [draft, setDraft] = useState(instructions);
  const [kept, setKept] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ draft, onChange });

  latest.current = { draft, onChange };

  // What is typed and not yet kept is kept when the page closes.
  useEffect(() => () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      latest.current.onChange({ instructions: latest.current.draft });
    }
  }, []);

  const keep = (text: string): void => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }

    timer.current = setTimeout(() => {
      timer.current = null;
      onChange({ instructions: text });
      setKept(true);
    }, KEEP_AFTER_MS);
  };

  return (
    <>
      <PageSection icon={UserRound} title={t("persona.nameTitle")} description={t("persona.nameDescription")}>
        <Input
          aria-label={t("persona.nameTitle")}
          className="max-w-sm"
          maxLength={PERSONA_LIMITS.name}
          placeholder={DEFAULT_SPEECH_PREFERENCE.name}
          defaultValue={name}
          onBlur={(event) => onChange({ name: event.currentTarget.value.trim() || DEFAULT_SPEECH_PREFERENCE.name })}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          data-testid="companion-name"
        />
      </PageSection>
      <PageSection icon={NotebookPen} title={t("persona.instructionsTitle")} description={t("persona.instructionsDescription")}>
        <CodeEditor
          value={draft}
          kind="markdown"
          label={t("persona.instructionsTitle")}
          placeholder={t("persona.instructionsPlaceholder")}
          className="min-h-48"
          onChange={(text) => {
            const bounded = text.slice(0, PERSONA_LIMITS.instructions);

            setDraft(bounded);
            setKept(false);
            keep(bounded);
          }}
          onSave={() => {
            if (timer.current !== null) {
              clearTimeout(timer.current);
              timer.current = null;
            }

            onChange({ instructions: draft });
            setKept(true);
          }}
        />
        <p className="text-xs text-muted-foreground" role="status">
          {t(kept ? "persona.kept" : "persona.keeping")} · {t("persona.length", { count: draft.length, limit: PERSONA_LIMITS.instructions })}
        </p>
      </PageSection>
    </>
  );
}
