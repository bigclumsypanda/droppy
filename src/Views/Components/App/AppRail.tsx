import { useTranslation } from "react-i18next";

import { TabsList, TabsTrigger } from "@/Views/Components/Ui/tabs";
import { cn } from "@/Views/Lib/Cn/cn";
import { AppRailStatus } from "@/Views/Models/App/AppRailStatus";
import type { AppRailProps } from "@/Views/Models/App/Interfaces/AppRailProps";
import type { AppRailBadge } from "@/Views/Models/App/Types/AppRailBadge";

/** A short window (a laptop at 150 % scale) tightens it. */
const TILE_CLASS =
  "relative flex size-10 [@media(max-height:760px)]:size-9 flex-none items-center justify-center rounded-lg transition-colors group-hover/rail:bg-accent group-focus-visible/rail:bg-accent group-aria-selected/rail:bg-accent";

/** The caller owns the `Tabs` root around it and the pages. The active look keys off `aria-selected`. */
export function AppRail<TValue extends string>({ label, items, status, testIdPrefix, onMark }: AppRailProps<TValue>)
{
  const { t } = useTranslation();

  return (
    <nav
      aria-label={label}
      className="flex w-14 shrink-0 flex-col items-center gap-2 border-r bg-sidebar/50 pt-3 pb-3 [@media(max-height:760px)]:pt-2 [@media(max-height:760px)]:pb-2"
    >
      <TabsList className="h-auto w-full gap-1 bg-transparent px-2 py-0" variant="line">
        {items.map((item) => {
          const Icon = item.icon;
          const name = t(item.labelKey);

          return (
            <TabsTrigger
              key={item.value}
              aria-label={name}
              className="group/rail h-auto flex-none rounded-lg border-0 p-0 text-muted-foreground after:hidden hover:text-foreground focus-visible:text-foreground focus-visible:ring-0 focus-visible:outline-none aria-selected:text-primary"
              data-testid={`${testIdPrefix}-${item.value}`}
              title={name}
              value={item.value}
            >
              <span className={TILE_CLASS}>
                <Icon aria-hidden="true" className="size-4!" />
                <RailBadge badge={status === undefined ? null : AppRailStatus.badge(item.topic, status)} />
              </span>
            </TabsTrigger>
          );
        })}
      </TabsList>
      <button
        type="button"
        aria-label={t("app:rail.mark")}
        className="mt-auto grid size-10 shrink-0 place-items-center rounded-lg outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        data-testid="app-rail-mark"
        title={t("app:rail.mark")}
        onClick={onMark}
      >
        <img alt="" aria-hidden="true" className="size-7 rounded-md shadow-xs" draggable={false} height={28} src="/logo.png" width={28} />
      </button>
    </nav>
  );
}

function RailBadge({ badge }: { readonly badge: AppRailBadge })
{
  if (badge === null) {
    return null;
  }

  if (badge.kind === "dot") {
    return <span aria-hidden="true" className={cn("absolute right-1.5 top-1.5 size-2 rounded-full ring-2 ring-card", badge.tone === "ok" ? "bg-success" : "bg-warning")} />;
  }

  return (
    <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-semibold leading-4 text-primary-foreground ring-2 ring-card">
      {badge.value > 99 ? "99+" : badge.value}
    </span>
  );
}
