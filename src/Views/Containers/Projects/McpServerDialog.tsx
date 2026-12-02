import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { McpServerDraft } from "@/Application/Workspace/Interfaces/McpServerDraft";
import { McpJsonEditing } from "@/Application/Workspace/Models/McpJsonEditing";
import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { Textarea } from "@/Views/Components/Ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";

import type { ResourceRoot } from "./Types/ResourceRoot";

/** `name` null: a new one. */
export interface McpServerEditing
{
  readonly name: string | null;
  readonly scope: ResourceRoot["scope"];
}

/** A server keeps its level when edited. */
export function McpServerDialog({ editing, roots, initial, taken, onClose, onSave }: {
  readonly editing: McpServerEditing | null;
  readonly roots: readonly ResourceRoot[];
  readonly initial: McpServerDraft | null;
  /** Not counting the server edited. */
  readonly taken: (scope: ResourceRoot["scope"]) => readonly string[];
  readonly onClose: () => void;
  readonly onSave: (scope: ResourceRoot["scope"], draft: McpServerDraft, previous: string | null) => Promise<void>;
})
{
  const { t } = useTranslation("project");
  const [draft, setDraft] = useState<McpServerDraft>(McpJsonEditing.draft("", null));
  const [scope, setScope] = useState<ResourceRoot["scope"]>("global");
  const [problem, setProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (editing !== null) {
      setDraft(initial ?? McpJsonEditing.draft("", null));
      setScope(editing.scope);
      setProblem(null);
      setFailure(null);
    }
  }, [editing, initial]);

  const change = (patch: Partial<McpServerDraft>): void => setDraft((current) => ({ ...current, ...patch }));

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const named = { ...draft, name: draft.name.trim() };
    const reason = McpJsonEditing.problem(named, taken(scope).filter((name) => name !== editing?.name));

    setProblem(reason);

    if (reason === null) {
      await onSave(scope, named, editing?.name ?? null).catch((error: unknown) => setFailure(error instanceof Error ? error.message : String(error)));
    }
  };

  return (
    <Dialog open={editing !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <form className="flex flex-col gap-4" onSubmit={(event) => void save(event)}>
          <DialogHeader>
            <DialogTitle>{editing?.name === null ? t("servers.newTitle") : editing?.name}</DialogTitle>
            <DialogDescription>{t("servers.formHint")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <Field invalid={problem === "name" || problem === "taken"}>
              <FieldLabel htmlFor="mcp-name">{t("servers.name")}</FieldLabel>
              <Input id="mcp-name" value={draft.name} autoFocus maxLength={64} placeholder="filesystem" onChange={(event) => change({ name: event.target.value })} />
              <FieldError>{problem === "name" || problem === "taken" ? t(problem === "name" ? "servers.nameInvalid" : "servers.nameTaken") : null}</FieldError>
            </Field>
            {editing?.name === null && roots.length > 1 && (
              <Field>
                <FieldLabel>{t("skills.level")}</FieldLabel>
                <ToggleGroup type="single" variant="outline" size="sm" value={scope} onValueChange={(value) => value !== "" && setScope(value as ResourceRoot["scope"])}>
                  {roots.map((root) => (
                    <ToggleGroupItem key={root.scope} value={root.scope} className="px-3">{t(root.scope === "project" ? "skills.levelProject" : "skills.levelGlobal")}</ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>
            )}
          </div>
          <ToggleGroup type="single" variant="outline" size="sm" value={draft.kind} onValueChange={(value) => value !== "" && change({ kind: value as McpServerDraft["kind"] })} className="self-start">
            <ToggleGroupItem value="command" className="px-3">{t("servers.kindCommand")}</ToggleGroupItem>
            <ToggleGroupItem value="http" className="px-3">{t("servers.kindHttp")}</ToggleGroupItem>
            <ToggleGroupItem value="sse" className="px-3">SSE</ToggleGroupItem>
          </ToggleGroup>
          {draft.kind === "command" && (
            <>
              <Field invalid={problem === "command"}>
                <FieldLabel htmlFor="mcp-command">{t("servers.command")}</FieldLabel>
                <Input id="mcp-command" className="font-mono text-xs" value={draft.command} placeholder="npx" onChange={(event) => change({ command: event.target.value })} />
                <FieldError>{problem === "command" ? t("servers.commandMissing") : null}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="mcp-args">{t("servers.args")}</FieldLabel>
                <Input
                  id="mcp-args"
                  className="font-mono text-xs"
                  value={draft.args}
                  placeholder="-y @modelcontextprotocol/server-filesystem ."
                  onChange={(event) => change({ args: event.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="mcp-env">{t("servers.env")}</FieldLabel>
                <Textarea id="mcp-env" className="min-h-14 font-mono text-xs" value={draft.env} placeholder="API_KEY=${API_KEY}" onChange={(event) => change({ env: event.target.value })} />
                <FieldDescription className="text-xs">{t("servers.envHint")}</FieldDescription>
              </Field>
            </>
          )}
          {draft.kind !== "command" && (
            <>
              <Field invalid={problem === "url"}>
                <FieldLabel htmlFor="mcp-url">URL</FieldLabel>
                <Input id="mcp-url" className="font-mono text-xs" value={draft.url} placeholder="https://example.com/mcp" onChange={(event) => change({ url: event.target.value })} />
                <FieldError>{problem === "url" ? t("servers.urlInvalid") : null}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="mcp-headers">{t("servers.headers")}</FieldLabel>
                <Textarea
                  id="mcp-headers"
                  className="min-h-14 font-mono text-xs"
                  value={draft.headers}
                  placeholder="Authorization: Bearer ${TOKEN}"
                  onChange={(event) => change({ headers: event.target.value })}
                />
              </Field>
            </>
          )}
          {failure !== null && <p className="text-sm text-destructive" role="alert">{failure}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>{t("skills.cancel")}</Button>
            <Button type="submit">{t("editor.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
