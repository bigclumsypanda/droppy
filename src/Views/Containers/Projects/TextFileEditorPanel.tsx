import { useTranslation } from "react-i18next";

import { CodeEditor } from "@/Views/Components/Editor/CodeEditor";
import { Button } from "@/Views/Components/Ui/button";
import type { WorkspaceTextFileEditor } from "@/Views/Hooks/Projects/Interfaces/WorkspaceTextFileEditor";
import { cn } from "@/Views/Lib/Cn/cn";

/** A file that is not there yet is written by its first Save. */
export function TextFileEditorPanel({ editor, kind, label, placeholder, className, onSaved }: {
  readonly editor: WorkspaceTextFileEditor;
  readonly kind: "markdown" | "json";
  readonly label: string;
  readonly placeholder?: string;
  readonly className?: string;
  readonly onSaved?: () => void;
})
{
  const { t } = useTranslation("project");

  const save = (): void => {
    if (editor.dirty || (!editor.exists && editor.text.trim().length > 0)) {
      void editor.save().then((done) => done && onSaved?.());
    }
  };

  let state = t("editor.saved");

  if (!editor.exists) {
    state = t("editor.notCreated");
  } else if (editor.dirty) {
    state = t("editor.unsaved");
  }

  return (
    <div className="flex min-h-0 flex-col gap-2">
      {editor.loaded && (
        <CodeEditor
          value={editor.text}
          onChange={editor.setText}
          onSave={save}
          kind={kind}
          label={label}
          className={cn("min-h-40", className)}
          {...(placeholder === undefined ? {} : { placeholder })}
        />
      )}
      {!editor.loaded && <div className={cn("min-h-40 animate-pulse rounded-md border bg-muted/40", className)} aria-hidden="true" />}
      <div className="flex items-center gap-2">
        <p className={cn("min-w-0 flex-1 truncate text-xs text-muted-foreground", editor.error !== null && "text-destructive")} role="status">
          {editor.error ?? state}
        </p>
        <Button type="button" variant="ghost" size="sm" disabled={!editor.dirty || editor.saving} onClick={editor.revert}>{t("editor.revert")}</Button>
        <Button type="button" size="sm" disabled={(!editor.dirty && editor.exists) || (!editor.exists && editor.text.trim().length === 0) || editor.saving || !editor.loaded} onClick={save}>
          {t("editor.save")}
        </Button>
      </div>
    </div>
  );
}
