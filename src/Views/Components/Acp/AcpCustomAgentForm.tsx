import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Field, FieldDescription, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { Textarea } from "@/Views/Components/Ui/textarea";
import type { AcpCustomAgentFormState } from "@/Views/Models/Acp/Interfaces/AcpCustomAgentFormState";

export function AcpCustomAgentForm({ state, error, onChange, onCancel, onSave }: {
  readonly state: AcpCustomAgentFormState;
  readonly error: string | null;
  readonly onChange: (state: AcpCustomAgentFormState) => void;
  readonly onCancel: () => void;
  readonly onSave: () => void;
})
{
  const { t } = useTranslation("app");

  return (
    <form
      className="grid gap-4 rounded-lg border bg-background/40 p-4 sm:grid-cols-2"
      data-testid="acp-custom-agent-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <Field>
        <FieldLabel htmlFor="acp-agent-name">{t("acp.page.form.name")}</FieldLabel>
        <Input id="acp-agent-name" autoComplete="off" placeholder={t("acp.page.form.namePlaceholder")} value={state.name} onChange={(event) => onChange({ ...state, name: event.target.value })} />
      </Field>
      <Field>
        <FieldLabel htmlFor="acp-agent-command">{t("acp.page.form.command")}</FieldLabel>
        <Input
          id="acp-agent-command"
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
          placeholder={t("acp.page.form.commandPlaceholder")}
          value={state.command}
          onChange={(event) => onChange({ ...state, command: event.target.value })}
        />
        <FieldDescription>{t("acp.page.form.commandHint")}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="acp-agent-args">{t("acp.page.form.args")}</FieldLabel>
        <Textarea
          id="acp-agent-args"
          spellCheck={false}
          className="min-h-20 font-mono"
          placeholder={t("acp.page.form.argsPlaceholder")}
          value={state.args}
          onChange={(event) => onChange({ ...state, args: event.target.value })}
        />
        <FieldDescription>{t("acp.page.form.argsHint")}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="acp-agent-env">{t("acp.page.form.env")}</FieldLabel>
        <Textarea
          id="acp-agent-env"
          spellCheck={false}
          className="min-h-20 font-mono"
          placeholder={t("acp.page.form.envPlaceholder")}
          value={state.env}
          onChange={(event) => onChange({ ...state, env: event.target.value })}
        />
        <FieldDescription>{t("acp.page.form.envHint")}</FieldDescription>
      </Field>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        {error !== null && <p role="alert" className="mr-auto text-sm text-destructive">{t(error)}</p>}
        <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={onCancel}>{t("acp.page.form.cancel")}</Button>
        <Button type="submit" size="sm">{state.id === null ? t("acp.page.form.add") : t("acp.page.form.save")}</Button>
      </div>
    </form>
  );
}
