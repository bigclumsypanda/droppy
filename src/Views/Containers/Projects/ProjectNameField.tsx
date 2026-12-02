import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { cn } from "@/Views/Lib/Cn/cn";

/** The folder keeps its name and the project id never changes, so its chats stay with it. */
export function ProjectNameField({ projectFile, projectFiles, onNotice }: {
  readonly projectFile: ProjectFile;
  readonly projectFiles: OpenProjectFileService;
  readonly onNotice: (message: string | null) => void;
})
{
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(projectFile.name);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setName(projectFile.name);
    }
  }, [projectFile]);

  const commit = async (): Promise<void> => {
    const trimmed = name.trim();

    if (trimmed === projectFile.name) {
      setInvalid(false);

      return;
    }

    if (trimmed.length === 0 || trimmed.length > PROJECT_LIMITS.maxNameLength) {
      setInvalid(true);
      onNotice(t("project:settingsNameInvalid"));

      return;
    }

    const accessor = projectFiles.accessor();

    if (accessor === null) {
      onNotice(t("project:settingsNoProject"));

      return;
    }

    try {
      await accessor.update({ ...accessor.get(), name: trimmed }, "Rename project");
      setName(trimmed);
      setInvalid(false);
      onNotice(t("project:settingsSaved"));
    } catch (renameError) {
      console.error("[droppy] project rename failed:", renameError);
      onNotice(t("project:errors.generic"));
    }
  };

  return (
    <input
      ref={inputRef}
      aria-label={t("project:fields.name")}
      aria-invalid={invalid || undefined}
      maxLength={PROJECT_LIMITS.maxNameLength}
      value={name}
      spellCheck={false}
      onBlur={() => void commit()}
      onChange={(event) => {
        setName(event.target.value);
        setInvalid(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          setName(projectFile.name);
          setInvalid(false);
          requestAnimationFrame(() => inputRef.current?.blur());
        }
      }}
      className={cn(
        "-mx-2 w-full max-w-xl rounded-md border border-transparent bg-transparent px-2 py-0.5 text-xl font-semibold tracking-tight outline-none transition-colors",
        "hover:border-border focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 aria-invalid:border-destructive",
      )}
      data-testid="project-name-field"
    />
  );
}
