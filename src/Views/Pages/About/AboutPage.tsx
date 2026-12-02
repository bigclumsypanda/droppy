import { Gift, Info } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PageSection } from "@/Views/Components/App/PageSection";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";
import { AboutLegalSection } from "@/Views/Containers/About/AboutLegalSection";
import { AboutSupportSection } from "@/Views/Containers/About/AboutSupportSection";
import { AboutUpdatesSection } from "@/Views/Containers/About/AboutUpdatesSection";
import type { AboutPageProps } from "@/Views/Models/About/Interfaces/AboutPageProps";

export function AboutPage({ bridge, appVersion }: AboutPageProps)
{
  const { t } = useTranslation("app");

  return (
    <WorkspacePage
      layout="sections"
      header={{ title: t("home:shell.pages.about.title"), description: t("home:shell.pages.about.description"), icon: Info }}
      testId="about-page"
    >
      <PageSection description={t("about.freeware")} icon={Gift} title={t("about.freewareTitle")} />
      {bridge !== undefined && <AboutUpdatesSection appVersion={appVersion} browser={bridge} />}
      {bridge !== undefined && <AboutSupportSection bridge={bridge} />}
      <AboutLegalSection appVersion={appVersion} />
    </WorkspacePage>
  );
}
