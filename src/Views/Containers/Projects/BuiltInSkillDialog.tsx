import { useTranslation } from "react-i18next";

import type { BuiltInSkill } from "@/Application/Agents/Interfaces/BuiltInSkill";
import { MarkdownText } from "@/Views/Components/Chat/MarkdownText";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";

export function BuiltInSkillDialog({ skill, onClose }: { readonly skill: BuiltInSkill | null; readonly onClose: () => void })
{
  const { t } = useTranslation("project");

  return (
    <Dialog open={skill !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col sm:max-w-3xl" data-testid="built-in-skill-dialog">
        <DialogHeader>
          <DialogTitle>{skill?.name ?? ""}</DialogTitle>
          <DialogDescription>{t("skills.builtInHint")}</DialogDescription>
        </DialogHeader>
        <div className="droppy-selectable max-h-[66vh] min-h-[40vh] overflow-auto rounded-md border px-5 py-4">
          <MarkdownText text={skill?.body ?? ""} className="text-sm leading-relaxed" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
