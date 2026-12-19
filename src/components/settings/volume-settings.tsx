"use client";

import { useState, useEffect, useRef } from "react";
import { syncSettingsToBackground } from "@/lib/extension";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { toast } from "@/lib/toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useT } from "@/lib/i18n";

// Constants
const MAX_VOLUME = 100;
const MIN_VOLUME = 0;
const DEFAULT_VOLUME = 80;

// Type for volume settings
export interface VolumeSettings {
  notificationVolume: number;
}

// Function to normalize volume from UI (0-100) to audio (0-1)
export const normalizeVolume = (volume: number): number => {
  return Math.max(0, Math.min(1, volume / MAX_VOLUME));
};

// Get volume settings from localStorage
export const getVolumeSettings = (): VolumeSettings => {
  if (typeof window === "undefined") {
    return {
      notificationVolume: DEFAULT_VOLUME,
    };
  }

  const savedSettings = localStorage.getItem("volume_settings");
  if (!savedSettings) {
    return {
      notificationVolume: DEFAULT_VOLUME,
    };
  }

  try {
    const parsed = JSON.parse(savedSettings) as Partial<VolumeSettings>;
    return {
      notificationVolume: parsed.notificationVolume ?? DEFAULT_VOLUME,
    };
  } catch (error) {
    console.error("Failed to parse volume settings:", error);
    return {
      notificationVolume: DEFAULT_VOLUME,
    };
  }
};

// Save volume settings to localStorage
export const saveVolumeSettings = (settings: VolumeSettings): void => {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem("volume_settings", JSON.stringify(settings));

    // o alarme do pomodoro pode tocar pelo service worker (aba fechada), e ele
    // so enxerga o chrome.storage — entao o volume precisa ser espelhado la
    try {
      const notificationSettings = JSON.parse(
        localStorage.getItem("notification_settings") ?? "{}"
      );

      syncSettingsToBackground({
        notificationsEnabled: notificationSettings.enabled ?? true,
        pomodoroNotifications: notificationSettings.pomodoroNotifications ?? true,
        habitReminders: notificationSettings.habitReminders ?? true,
        notificationVolume: Math.max(
          0,
          Math.min(1, settings.notificationVolume / 100)
        ),
      });
    } catch (error) {
      console.error("Failed to mirror volume settings:", error);
    }

    // Dispatch custom event so other components can react to volume changes
    window.dispatchEvent(
      new CustomEvent("volume_settings_changed", { detail: settings })
    );
  } catch (error) {
    console.error("Failed to save volume settings:", error);
  }
};

// Reset volume settings to defaults
export const resetVolumeSettings = (): VolumeSettings => {
  const defaultSettings: VolumeSettings = {
    notificationVolume: DEFAULT_VOLUME,
  };

  saveVolumeSettings(defaultSettings);
  return defaultSettings;
};

// Play test sound for volume preview
export const playTestSound = (volume: number): void => {
  // Stop any previously playing test sounds
  if (window._testSoundInstance) {
    try {
      window._testSoundInstance.pause();
      window._testSoundInstance.currentTime = 0;
    } catch (err) {
      console.error("Error stopping previous test sound:", err);
    }
  }

  try {
    const audio = new Audio("/sounds/notification.mp3");
    audio.volume = normalizeVolume(volume);

    // Store the audio instance globally so we can stop it later
    window._testSoundInstance = audio;

    audio.play().catch((err) => {
      console.error("Error playing test sound:", err);
    });
  } catch (error) {
    console.error("Error setting up test sound:", error);
  }
};

export function VolumeSettings() {
  const { t } = useT();

  const [settings, setSettings] = useState<VolumeSettings>({
    notificationVolume: DEFAULT_VOLUME,
  });
  const [isTestingNotification, setIsTestingNotification] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load settings from localStorage
  useEffect(() => {
    setSettings(getVolumeSettings());
  }, []);

  // Save settings to localStorage when they change
  useEffect(() => {
    // Clear any previous save timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Set a new timeout to save settings (debounce)
    saveTimeoutRef.current = setTimeout(() => {
      saveVolumeSettings(settings);
    }, 300);

    // Clean up timeout on unmount
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [settings]);

  const handleNotificationVolumeChange = (value: number[]) => {
    const volume = value[0];
    setSettings((prev) => ({ ...prev, notificationVolume: volume }));
  };

  const testNotificationVolume = () => {
    if (isTestingNotification) return; // Prevent multiple clicks

    setIsTestingNotification(true);
    playTestSound(settings.notificationVolume);
    toast.info("Playing test notification", {
      description: t("volume.testingNotification"),
    });

    // Reset the testing state after a short delay
    setTimeout(() => setIsTestingNotification(false), 1000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("volume.title")}</CardTitle>
        <CardDescription>
          Adjust volume levels for the application
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{t("volume.notification")}</Label>
              <span className="text-xs text-muted-foreground">
                {settings.notificationVolume}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              {settings.notificationVolume === 0 ? (
                <VolumeX className="h-4 w-4 text-muted-foreground" />
              ) : (
                <Volume2 className="h-4 w-4 text-muted-foreground" />
              )}
              <Slider
                value={[settings.notificationVolume]}
                min={MIN_VOLUME}
                max={MAX_VOLUME}
                step={1}
                onValueChange={handleNotificationVolumeChange}
                className="flex-1"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={testNotificationVolume}
                className="h-8 text-xs"
                disabled={isTestingNotification}
              >
                Test
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Controls the volume level for notification sounds
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
