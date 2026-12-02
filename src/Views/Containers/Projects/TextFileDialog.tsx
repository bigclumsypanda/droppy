import { useTranslation } from "react-i18next";

import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { useWorkspaceTextFile } from "@/Views/Hooks/Projects/useWorkspaceTextFile";

import { TextFileEditorPanel } from "./TextFileEditorPanel";

/** `path` null keeps it closed. */
export function TextFileDialog({ port, path, title, description, kind, onClose, onSaved }: {
  readonly port: WorkspacePort;
  readonly path: string | null;
  readonly title: string;
  readonly description: string;
  readonly kind: "markdown" | "json";
  readonly onClose: () => void;
  readonly onSaved: () => void;
})
{
  const { t } = useTranslation("project");
  const editor = useWorkspaceTextFile(port, path, onSaved);

  return (
    <Dialog open={path !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col sm:max-w-3xl" data-testid="text-file-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="truncate font-mono text-xs" title={path ?? ""}>{description}</DialogDescription>
        </DialogHeader>
        <TextFileEditorPanel editor={editor} kind={kind} label={title} className="max-h-[62vh] min-h-[50vh] overflow-auto" />
        {path !== null && (
          <Button type="button" variant="link" size="sm" className="-mt-2 self-start px-0 text-xs text-muted-foreground" onClick={() => void port.openPath(path)}>
            {t("editor.openOutside")}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
