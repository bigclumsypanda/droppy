import { ChevronDown, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/Views/Components/Ui/collapsible";
import { Switch } from "@/Views/Components/Ui/switch";
import { cn } from "@/Views/Lib/Cn/cn";

/**
 * One switch for the whole permission, on while any of it is allowed. `locked` actions are shown on and cannot be
 * turned off. In two columns the card takes three rows of the page's grid (a subgrid), so neighbours match in height
 * and their "Choose actions" line up.
 */
export function ToolPermissionCard({ id, icon: Icon, tools, locked = [], disabled, onSet, className }: {
  readonly id: string;
  readonly icon: LucideIcon;
  readonly tools: readonly string[];
  readonly locked?: readonly string[];
  readonly disabled: ReadonlySet<string>;
  readonly onSet: (tools: readonly string[], on: boolean) => void;
  readonly className?: string;
})
{
  const { t } = useTranslation("project");
  const titleId = useId();
  const title = t(`security.groups.${id}.title`);
  const on = tools.filter((tool) => !disabled.has(tool)).length;
  const allOn = on === tools.length;
  const anyOn = on > 0;
  const choices = tools.length + locked.length > 1;

  return (
    <Collapsible asChild>
      <section
        aria-labelledby={titleId}
        className={cn(
          "flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground shadow-xs transition-colors md:row-span-3 md:mb-3 md:grid md:grid-rows-subgrid",
          !anyOn && "bg-muted/30",
          className,
        )}
        data-testid={`security-group-${id}`}
      >
        <div className={cn("flex min-w-0 items-start gap-3 px-4 pt-4", choices ? "pb-3" : "pb-4")}>
          <span
            aria-hidden="true"
            className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors", anyOn ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}
          >
            <Icon className="size-[1.125rem]" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h3 id={titleId} className={cn("text-sm font-semibold", !anyOn && "text-muted-foreground")}>{title}</h3>
            <p className="text-sm text-pretty text-muted-foreground">{t(`security.groups.${id}.description`)}</p>
          </div>
          <Switch className="mt-1" checked={anyOn} aria-labelledby={titleId} onCheckedChange={(next) => onSet(tools, next)} data-testid={`security-switch-${id}`} />
        </div>
        {choices && (
          <div className="flex min-w-0 items-center gap-2 border-t px-2 py-1">
            <CollapsibleTrigger className="group/actions flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <ChevronDown aria-hidden="true" className="size-3.5 transition-transform group-data-[state=open]/actions:rotate-180 motion-reduce:transition-none" />
              {t("security.chooseActions")}
            </CollapsibleTrigger>
            {!allOn && (
              <span className="ml-auto pr-2 text-xs font-medium tabular-nums text-foreground">
                {anyOn ? t("security.actionsOn", { on, total: tools.length }) : t("security.off")}
              </span>
            )}
          </div>
        )}
        <CollapsibleContent>
          <ul className="flex flex-col border-t px-2 py-1.5">
            {locked.map((tool) => (
              <li key={tool} className="flex min-w-0 items-center justify-between gap-3 rounded-md px-2 py-1.5" title={t("security.locked")}>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm">{t(`security.tools.${tool}`)}</span>
                  <span className="text-xs text-muted-foreground">{t("security.locked")}</span>
                </span>
                <Switch size="sm" checked disabled aria-label={t(`security.tools.${tool}`)} />
              </li>
            ))}
            {tools.map((tool) => {
              const label = t(`security.tools.${tool}`, { defaultValue: tool });

              return (
                <li key={tool}>
                  {/* The whole row switches: the words are the switch's label. */}
                  <label htmlFor={`${titleId}-${tool}`} className="flex min-w-0 cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50">
                    <span className={cn("truncate text-sm", disabled.has(tool) && "text-muted-foreground")} title={tool}>{label}</span>
                    <Switch
                      id={`${titleId}-${tool}`}
                      size="sm"
                      checked={!disabled.has(tool)}
                      onCheckedChange={(next) => onSet([tool], next)}
                      data-testid={`security-tool-${tool}`}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}
