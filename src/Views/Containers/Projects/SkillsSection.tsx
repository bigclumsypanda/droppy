import { BookMarked, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { BUILT_IN_SKILLS } from "@/Application/Agents/Config/BuiltInSkills";
import type { BuiltInSkill } from "@/Application/Agents/Interfaces/BuiltInSkill";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { WorkspaceSkill } from "@/Application/Workspace/Interfaces/WorkspaceSkill";
import { PageSection } from "@/Views/Components/App/PageSection";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/Views/Components/Ui/alert-dialog";
import { Badge } from "@/Views/Components/Ui/badge";
import { Button } from "@/Views/Components/Ui/button";
import { Switch } from "@/Views/Components/Ui/switch";

import { BuiltInSkillDialog } from "./BuiltInSkillDialog";
import { NewSkillDialog } from "./NewSkillDialog";
import { TextFileDialog } from "./TextFileDialog";
import type { BuiltInSkillSwitches } from "./Types/BuiltInSkillSwitches";
import type { ResourceRoot } from "./Types/ResourceRoot";

/**
 * The project's skills win over the home folder's by name; deleting moves to the system trash. Built-in skills come
 * first, read-only: they live in the app; a switchable one is switched for every chat.
 */
export function SkillsSection({ skills, builtIn, roots, port, onChanged, onError }: {
  readonly skills: readonly WorkspaceSkill[];
  readonly builtIn: BuiltInSkillSwitches;
  readonly roots: readonly ResourceRoot[];
  readonly port: WorkspacePort;
  readonly onChanged: () => void;
  readonly onError: (error: unknown) => void;
})
{
  const { t } = useTranslation("project");
  const [editing, setEditing] = useState<WorkspaceSkill | { readonly name: string; readonly path: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<WorkspaceSkill | null>(null);
  const [reading, setReading] = useState<BuiltInSkill | null>(null);
  // A folder's skill named like a built-in one is not given to the agent: it is not listed either.
  const own = skills.filter((skill) => !BUILT_IN_SKILLS.some((builtIn) => builtIn.name === skill.name));

  const remove = async (skill: WorkspaceSkill): Promise<void> => {
    await port.trashPath(skill.path.replace(/[\\/]SKILL\.md$/iu, ""));
    onChanged();
  };

  return (
    <PageSection
      title={t("workspace.skillsTitle")}
      description={t("workspace.skillsHint")}
      icon={BookMarked}
      actions={
        <Button type="button" variant="outline" size="sm" disabled={roots.length === 0} onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" />
          {t("skills.new")}
        </Button>
      }
      testId="workspace-skills"
    >
      <ul className="flex flex-col divide-y rounded-md border">
        {BUILT_IN_SKILLS.map((skill) => (
          <li key={skill.name} className="flex min-w-0 items-center gap-3 px-3 py-2" data-testid="built-in-skill">
            <button type="button" className="flex min-w-0 flex-1 flex-col text-left outline-none focus-visible:underline" onClick={() => setReading(skill)}>
              <span className="text-sm font-medium">{skill.name}</span>
              <span className="line-clamp-2 text-xs text-muted-foreground">{skill.description}</span>
            </button>
            <Badge variant="secondary">{t("skills.builtIn")}</Badge>
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={t("skills.read", { name: skill.name })} onClick={() => setReading(skill)}>
              <Eye aria-hidden="true" />
            </Button>
            {skill.switchable === true && (
              <Switch
                checked={!builtIn.off.includes(skill.name)}
                aria-label={t("skills.use", { name: skill.name })}
                title={t("skills.use", { name: skill.name })}
                onCheckedChange={(on) => builtIn.set(skill.name, on)}
                data-testid="built-in-skill-switch"
              />
            )}
            {skill.switchable !== true && <span aria-hidden="true" className="w-8 shrink-0" />}
          </li>
        ))}
      </ul>
      {own.length === 0 ? <p className="text-sm text-muted-foreground">{t("workspace.noSkills")}</p> : (
        <ul className="flex flex-col divide-y rounded-md border">
          {own.map((skill) => (
            <li key={skill.path} className="group flex min-w-0 items-center gap-3 px-3 py-2">
              <button type="button" className="flex min-w-0 flex-1 flex-col text-left outline-none focus-visible:underline" onClick={() => setEditing(skill)}>
                <span className="text-sm font-medium">{skill.name}</span>
                <span className="line-clamp-2 text-xs text-muted-foreground">{skill.description}</span>
              </button>
              <Badge variant="outline">{t(skill.scope === "project" ? "workspace.levelProject" : "workspace.levelGlobal")}</Badge>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={t("skills.edit", { name: skill.name })} onClick={() => setEditing(skill)}>
                <Pencil aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={t("skills.delete", { name: skill.name })} onClick={() => setDeleting(skill)}>
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <BuiltInSkillDialog skill={reading} onClose={() => setReading(null)} />
      <TextFileDialog
        port={port}
        path={editing?.path ?? null}
        title={editing?.name ?? ""}
        description={editing?.path ?? ""}
        kind="markdown"
        onClose={() => setEditing(null)}
        onSaved={onChanged}
      />
      <NewSkillDialog
        open={creating}
        roots={roots}
        taken={[...skills.map((skill) => skill.name), ...BUILT_IN_SKILLS.map((skill) => skill.name)]}
        port={port}
        onClose={() => setCreating(false)}
        onCreated={(skill) => {
          setCreating(false);
          onChanged();
          setEditing(skill);
        }}
        onError={onError}
      />
      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("skills.deleteTitle", { name: deleting?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("skills.deleteHint")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("skills.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting !== null && void remove(deleting).catch(onError)}>{t("skills.deleteConfirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageSection>
  );
}
