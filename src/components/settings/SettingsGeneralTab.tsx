import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { NotificationSettings } from "./notification-settings";
import { NewTabSettings } from "./newtab-settings";
import { VolumeSettings } from "./volume-settings";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "@/lib/toast";
import { isExtension, resetWindowBounds } from "@/lib/extension";
import { useT } from "@/lib/i18n";
export function SettingsGeneralTab() {
  const { t } = useT();

  const handleReset = () => {
    // Clear all localStorage data
    localStorage.clear();

    // Reset all settings to default
    window.location.reload();

    toast.success(t("settings.resetDone"), {
      description: t("settings.resetDoneHint"),
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.permissions")}</CardTitle>
          <CardDescription>
            {t("settings.permissionsHint")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NotificationSettings />
        </CardContent>
      </Card>

      <VolumeSettings />

      {isExtension && <NewTabSettings />}

      {isExtension && (
        <Card>
          <CardHeader>
            <CardTitle>{t("settings.windowSize")}</CardTitle>
            <CardDescription>
              {t("settings.windowSizeHint")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              onClick={() => {
                void resetWindowBounds().then(() =>
                  toast.success(t("settings.windowSizeDone"), {
                    description: t("settings.windowSizeDoneHint"),
                  })
                );
              }}
            >
              {t("settings.windowSizeReset")}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.reset")}</CardTitle>
          <CardDescription>
            {t("settings.resetHint")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">{t("settings.resetButton")}</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("settings.resetConfirm")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("settings.resetConfirmHint")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleReset}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {t("settings.reset")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
