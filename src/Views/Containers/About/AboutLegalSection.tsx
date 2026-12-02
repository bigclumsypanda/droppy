import { FileText, Library, Scale } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { AppVersionLabel } from "@/Shared/Lib/Models/AppVersionLabel";
import { AboutActionButton } from "@/Views/Components/About/AboutActionButton";
import { PageSection } from "@/Views/Components/App/PageSection";
import { LegalDocumentDialog } from "@/Views/Containers/App/LegalDocumentDialog";
import type { LegalDocumentKind } from "@/Views/Models/Legal/LegalDocuments";
import { LEGAL_COPYRIGHT_HOLDER, LEGAL_COPYRIGHT_YEAR } from "@/Views/Models/Legal/LegalDocuments";

export function AboutLegalSection({ appVersion }: { readonly appVersion?: string })
{
  const { t } = useTranslation();
  const [legalKind, setLegalKind] = useState<LegalDocumentKind | null>(null);

  return (
    <PageSection icon={Scale} description={t("app:about.legalDescription")} title={t("app:about.legalTitle")}>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-muted-foreground">{t("app:about.versionLabel")}</span>
          <span data-testid="about-legal-version">{appVersion === undefined ? "—" : AppVersionLabel.format(appVersion)}</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-muted-foreground">{t("app:about.copyrightHolder")}</span>
          <span>{t("app:about.copyright", { year: LEGAL_COPYRIGHT_YEAR, holder: LEGAL_COPYRIGHT_HOLDER })}</span>
        </div>
      </div>
      <div className="grid gap-3 @2xl/workspace:grid-cols-2">
        <AboutActionButton
          description={t("app:about.licenseHint")}
          icon={FileText}
          testId="about-legal-license"
          title={t("app:about.license")}
          onClick={() => setLegalKind("license")}
        />
        <AboutActionButton
          description={t("app:about.thirdPartyHint")}
          icon={Library}
          testId="about-legal-notices"
          title={t("app:about.thirdParty")}
          onClick={() => setLegalKind("notices")}
        />
      </div>
      {legalKind !== null && (
        <LegalDocumentDialog
          kind={legalKind}
          title={t(legalKind === "license" ? "app:about.license" : "app:about.thirdParty")}
          onClose={() => setLegalKind(null)}
        />
      )}
    </PageSection>
  );
}
