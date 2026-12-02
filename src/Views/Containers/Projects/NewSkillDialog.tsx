import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { SkillTemplate } from "@/Application/Workspace/Models/SkillTemplate";
import { WorkspacePaths } from "@/Application/Workspace/Models/WorkspacePaths";
import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";

import type { ResourceRoot } from "./Types/ResourceRoot";

/** Written as `.agents/skills/<name>/SKILL.md`, then opened in the editor. */
export function NewSkillDialog({ open, roots, taken, port, onClose, onCreated, onError }: {
  readonly open: boolean;
  readonly roots: readonly ResourceRoot[];
  readonly taken: readonly string[];
  readonly port: WorkspacePort;
  readonly onClose: () => void;
  readonly onCreated: (skill: { readonly name: string; readonly path: string }) => void;
  readonly onError: (error: unknown) => void;
})
{
  const { t } = useTranslation("project");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<ResourceRoot["scope"]>(roots[0]?.scope ?? "global");
  const [problem, setProblem] = useState<string | null>(null);
  const slug = SkillTemplate.slug(name);

  useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setProblem(null);
      setScope(roots[0]?.scope ?? "global");
    }
  }, [open, roots]);

  const create = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const root = roots.find((candidate) => candidate.scope === scope);

    if (slug.length === 0 || root === undefined) {
      setProblem(t("skills.nameInvalid"));

      return;
    }

    const path = WorkspacePaths.resolve(root.root, root.root, `.agents/skills/${slug}/SKILL.md`);

    if (taken.includes(slug) || (await port.pathInfo(path)).exists) {
      setProblem(t("skills.nameTaken"));

      return;
    }

    await port.makeFolder(path.replace(/[\\/]SKILL\.md$/u, ""));
    await port.writeWorkspaceBytes(path, new TextEncoder().encode(SkillTemplate.text(slug, description)));
    onCreated({ name: slug, path });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <form className="flex flex-col gap-4" onSubmit={(event) => void create(event).catch(onError)}>
          <DialogHeader>
            <DialogTitle>{t("skills.newTitle")}</DialogTitle>
            <DialogDescription>{t("skills.newHint")}</DialogDescription>
          </DialogHeader>
          <Field invalid={problem !== null}>
            <FieldLabel htmlFor="new-skill-name">{t("skills.name")}</FieldLabel>
            <Input id="new-skill-name" value={name} autoFocus maxLength={64} placeholder="pdf-reports" onChange={(event) => setName(event.target.value)} />
            {slug.length > 0 && slug !== name && <FieldDescription className="text-xs">{t("skills.folder", { slug })}</FieldDescription>}
            <FieldError>{problem}</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor="new-skill-description">{t("skills.description")}</FieldLabel>
            <Input id="new-skill-description" value={description} maxLength={300} placeholder={t("skills.descriptionPlaceholder")} onChange={(event) => setDescription(event.target.value)} />
          </Field>
          {roots.length > 1 && (
            <Field>
              <FieldLabel>{t("skills.level")}</FieldLabel>
              <ToggleGroup type="single" variant="outline" size="sm" value={scope} onValueChange={(value) => value !== "" && setScope(value as ResourceRoot["scope"])} className="self-start">
                {roots.map((root) => (
                  <ToggleGroupItem key={root.scope} value={root.scope} className="px-3">
                    {t(root.scope === "project" ? "skills.levelProject" : "skills.levelGlobal")}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>{t("skills.cancel")}</Button>
            <Button type="submit" disabled={slug.length === 0 || description.trim().length === 0}>{t("skills.create")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
