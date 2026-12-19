"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "@/lib/toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  isBrowserNotificationSupported,
  getNotificationSettings,
  saveNotificationSettings,
  NotificationSettings as NotificationSettingsType,
  sendNotification,
  checkNotificationPermission,
  resetNotificationSettings,
} from "@/lib/notification";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useT } from "@/lib/i18n";

export function NotificationSettings() {
  const { t } = useT();

  const [settings, setSettings] = useState<NotificationSettingsType>({
    enabled: true,
    habitReminders: true,
    pomodoroNotifications: true,
  });
  const [notificationsSupported, setNotificationsSupported] = useState(true);
  const [loading, setLoading] = useState(false);

  // Check if the browser supports notifications
  useEffect(() => {
    setNotificationsSupported(isBrowserNotificationSupported());
  }, []);

  // Load settings from localStorage
  useEffect(() => {
    const savedSettings = getNotificationSettings();

    // If the saved settings have notifications disabled, but this is the first load,
    // we'll reset to the default enabled state
    if (
      !savedSettings.enabled &&
      !localStorage.getItem("notification_settings_initialized")
    ) {
      localStorage.setItem("notification_settings_initialized", "true");
      resetNotificationSettings();
      setSettings({
        enabled: true,
        habitReminders: true,
        pomodoroNotifications: true,
      });
    } else {
      setSettings(savedSettings);
    }

    // Automatically request permission if notifications are enabled by default
    // but we don't have permission yet
    const checkAndRequestPermission = async () => {
      if (savedSettings.enabled && isBrowserNotificationSupported()) {
        await checkNotificationPermission();
      }
    };

    checkAndRequestPermission();
  }, []);

  // Save settings to localStorage when they change
  useEffect(() => {
    saveNotificationSettings(settings);
  }, [settings]);

  const requestNotificationPermission = async () => {
    setLoading(true);

    if (!notificationsSupported) {
      toast.error(t("notifSet.unsupported"), {
        description: "Your browser does not support notifications.",
      });
      setLoading(false);
      return;
    }

    try {
      const permission = await checkNotificationPermission();

      if (permission) {
        setSettings((prev) => ({ ...prev, enabled: true }));
        toast.success(t("notifSet.enabled"), {
          description: "You will receive notifications when needed.",
        });
      } else {
        toast.error(t("notifSet.denied"), {
          description:
            "You denied permission for notifications. Please enable them in your browser settings.",
        });
      }
    } catch (error) {
      console.error("Error requesting permission:", error);
      toast.error("Error enabling notifications", {
        description:
          "An error occurred while requesting permission for notifications.",
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleNotifications = async () => {
    if (!settings.enabled) {
      await requestNotificationPermission();
    } else {
      setSettings((prev) => ({ ...prev, enabled: false }));
      toast.info(t("notifSet.disabled"), {
        description: "You will no longer receive notifications.",
      });
    }
  };

  const testBrowserNotification = async () => {
    if (!settings.enabled) {
      toast.error(t("notifSet.areDisabled"), {
        description: t("notifSet.enableFirst"),
      });
      return;
    }

    setLoading(true);
    try {
      const sent = await sendNotification(t("notifSet.testTitle"), {
        body: t("notifSet.testBody"),
        requireInteraction: false,
      });

      if (sent) {
        toast.success(t("notifSet.sent"), {
          description: "The notification was sent successfully.",
        });
      } else {
        toast.error("Failed to send notification", {
          description: t("notifSet.deniedHint"),
        });
      }
    } catch (error) {
      console.error("Error sending notification:", error);
      toast.error("Error sending notification", {
        description: "An error occurred while sending the notification.",
      });
    } finally {
      setLoading(false);
    }
  };

  const resetSettings = () => {
    resetNotificationSettings();
    const defaultSettings = getNotificationSettings();
    setSettings(defaultSettings);
    toast.success(t("notifSet.resetDone"), {
      description: t("notifSet.resetDoneHint"),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("notifSet.title")}</CardTitle>
        <CardDescription>
          Configure how you want to receive notifications and reminders
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {!notificationsSupported && (
          <Alert className="border bg-yellow-500/20">
            <AlertDescription>
              Your browser does not support notifications. Some features may not
              work properly.
            </AlertDescription>
          </Alert>
        )}

        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label>{t("notifSet.enable")}</Label>
            <p className="text-sm text-muted-foreground">
              Allow Ristretto to send notifications to you
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={toggleNotifications}
            className="space-x-2"
            disabled={!notificationsSupported || loading}
          >
            {settings.enabled ? (
              <>
                <Bell className="h-4 w-4" />
                <span>{t("common.enabled")}</span>
              </>
            ) : (
              <>
                <BellOff className="h-4 w-4" />
                <span>{t("common.disabled")}</span>
              </>
            )}
          </Button>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label>{t("notifSet.habits")}</Label>
              <p className="text-sm text-muted-foreground">
                Receive reminders when it's time to complete your habits
              </p>
            </div>
            <Switch
              checked={settings.enabled && settings.habitReminders}
              onCheckedChange={(checked) =>
                setSettings((prev) => ({ ...prev, habitReminders: checked }))
              }
              disabled={!settings.enabled || !notificationsSupported || loading}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label>{t("notifSet.pomodoro")}</Label>
              <p className="text-sm text-muted-foreground">
                Receive visual notifications when your pomodoro sessions end
                (alarm sound is controlled separately)
              </p>
            </div>
            <Switch
              checked={settings.enabled && settings.pomodoroNotifications}
              onCheckedChange={(checked) =>
                setSettings((prev) => ({
                  ...prev,
                  pomodoroNotifications: checked,
                }))
              }
              disabled={!settings.enabled || !notificationsSupported || loading}
            />
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={testBrowserNotification}
          disabled={!settings.enabled || !notificationsSupported || loading}
          className="flex-1 min-w-[120px]"
          size="sm"
        >
          Test Notification
        </Button>
        <Button
          variant="destructive"
          onClick={resetSettings}
          className="flex-1 min-w-[120px]"
          size="sm"
        >
          Reset Notification Settings
        </Button>
      </CardFooter>
    </Card>
  );
}
