import { Cpu, Gpu } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ComputeHardware } from "@/Application/Speech/Interfaces/ComputeHardware";
import { SpeechModelLabels } from "@/Views/Models/Voice/SpeechModelLabels";

export function ComputerSummary({ hardware }: { readonly hardware: ComputeHardware })
{
  const { t } = useTranslation("onboarding");

  const sized = (megabytes: number): string => {
    const { unit, size } = SpeechModelLabels.size(megabytes);

    return t(`voice.${unit}`, { size });
  };

  return (
    <section className="flex flex-col gap-1.5 text-xs text-muted-foreground" aria-label={t("voice.computer")} data-testid="setup-computer">
      <span className="font-medium text-foreground/80">{t("voice.computer")}</span>
      <span className="flex min-w-0 items-center gap-2">
        <Cpu aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="truncate">{t("voice.computerCpu", { name: hardware.cpu.name, memory: sized(hardware.cpu.memoryMb) })}</span>
      </span>
      {hardware.cards.map((card) => (
        <span key={card.key} className="flex min-w-0 items-center gap-2">
          <Gpu aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">
            {card.integrated ? t("voice.computerBuiltIn", { name: card.name }) : t("voice.computerCard", { name: card.name, memory: sized(card.memoryMb) })}
          </span>
        </span>
      ))}
    </section>
  );
}
