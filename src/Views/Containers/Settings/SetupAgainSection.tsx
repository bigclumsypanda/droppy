import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";

export function SetupAgainSection({ onRun }: { readonly onRun: () => void })
{
  const { t } = useTranslation("onboarding");

  return (
    <PageSection
      icon={Sparkles}
      title={t("again.title")}
      description={t("again.description")}
      actions={<Button type="button" variant="outline" onClick={onRun} data-testid="settings-run-setup">{t("again.run")}</Button>}
      testId="settings-setup"
    />
  );
}
