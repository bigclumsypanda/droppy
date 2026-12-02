import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
// The toasts' stylesheet is bundled: the patched sonner (pnpm-workspace.yaml) no
// longer injects it as a runtime `<style>`, which the release CSP would drop.
import "sonner/dist/styles.css";

import { useTheme } from "@/Views/Providers/Theme/theme-context";

export function Toaster({ ...props }: ToasterProps)
{
  const { resolvedTheme } = useTheme();

  return (
    <Sonner
      theme={resolvedTheme}
      className="toaster group"
      toastOptions={{ classNames: { toast: "droppy-glass" } }}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={{
        // Toasts float above everything, so they are glass (`.droppy-glass` adds the blur behind them).
        "--normal-bg": "color-mix(in oklab, var(--popover) var(--glass-fill), transparent)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "var(--border)",
        "--border-radius": "var(--radius)",
      } as CSSProperties}
      {...props}
    />
  );
}
