import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Input } from "@/Views/Components/Ui/input";

export function NameDialog(properties: {
  readonly open: boolean;
  readonly title: string;
  readonly label: string;
  readonly initial: string;
  readonly confirmLabel: string;
  readonly onConfirm: (name: string) => void;
  readonly onCancel: () => void;
})
{
  const { t } = useTranslation("app");
  const [name, setName] = useState(properties.initial);
  const inputId = useId();

  useEffect(() => {
    if (properties.open) {
      setName(properties.initial);
    }
  }, [properties.initial, properties.open]);

  const trimmed = name.trim();

  return (
    <Dialog open={properties.open} onOpenChange={(open) => !open && properties.onCancel()}>
      <DialogContent className="sm:max-w-sm">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();

            if (trimmed.length > 0) {
              properties.onConfirm(trimmed);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{properties.title}</DialogTitle>
          </DialogHeader>
          <label className="flex flex-col gap-1.5 text-sm" htmlFor={inputId}>
            {properties.label}
            <Input id={inputId} value={name} autoFocus onChange={(event) => setName(event.target.value)} maxLength={120} />
          </label>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={properties.onCancel}>{t("sidebar.cancel")}</Button>
            <Button type="submit" disabled={trimmed.length === 0}>{properties.confirmLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
