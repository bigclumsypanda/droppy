import { useTranslation } from "react-i18next";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/Views/Components/Ui/alert-dialog";

export function ConfirmDialog(properties: {
  readonly open: boolean;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
})
{
  const { t } = useTranslation("app");

  return (
    <AlertDialog open={properties.open} onOpenChange={(open) => !open && properties.onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{properties.title}</AlertDialogTitle>
          <AlertDialogDescription>{properties.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("sidebar.cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={properties.onConfirm}>{properties.confirmLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
