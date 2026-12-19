import { toast } from "@/lib/toast";
import { translate } from "@/lib/i18n";
import {
  isExtension,
  notifyViaBackground,
  syncSettingsToBackground,
} from "@/lib/extension";

export interface NotificationSettings {
  enabled: boolean;
  habitReminders: boolean;
  pomodoroNotifications: boolean;
}

/** Espelha as preferencias no chrome.storage para o service worker ler. */
const mirrorToBackground = (settings: NotificationSettings) => {
  let notificationVolume = 1;

  try {
    const volumeSettings = localStorage.getItem("volume_settings");
    if (volumeSettings) {
      const parsed = JSON.parse(volumeSettings);
      notificationVolume = Math.max(
        0,
        Math.min(1, (parsed.notificationVolume ?? 100) / 100)
      );
    }
  } catch {
    // mantem o volume padrao
  }

  syncSettingsToBackground({
    notificationsEnabled: settings.enabled,
    pomodoroNotifications: settings.pomodoroNotifications,
    habitReminders: settings.habitReminders,
    notificationVolume,
  });
};

// Function to get notification settings from localStorage
export const getNotificationSettings = (): NotificationSettings => {
  if (typeof window === "undefined") {
    return {
      enabled: false,
      habitReminders: false,
      pomodoroNotifications: false,
    };
  }

  try {
    const savedSettings = localStorage.getItem("notification_settings");
    if (savedSettings) {
      const parsedSettings = JSON.parse(savedSettings);
      mirrorToBackground(parsedSettings);
      return parsedSettings;
    }
  } catch (error) {
    console.error("Failed to parse notification settings:", error);
  }

  // Default settings if nothing is saved - now enabled by default
  const defaultSettings = {
    enabled: true,
    habitReminders: true,
    pomodoroNotifications: true,
  };
  console.log("Using default notification settings:", defaultSettings);

  // Save default settings to localStorage on first load
  try {
    localStorage.setItem(
      "notification_settings",
      JSON.stringify(defaultSettings)
    );
  } catch (error) {
    console.error("Error saving default notification settings:", error);
  }

  return defaultSettings;
};

// Function to save notification settings
export const saveNotificationSettings = (
  settings: NotificationSettings
): void => {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem("notification_settings", JSON.stringify(settings));
    mirrorToBackground(settings);

    // Dispatch event to notify components about the change in settings
    window.dispatchEvent(
      new CustomEvent("notification_settings_changed", { detail: settings })
    );
  } catch (error) {
    console.error("Failed to save notification settings:", error);
  }
};

// Check if the browser supports notifications
export const isBrowserNotificationSupported = (): boolean => {
  return typeof window !== "undefined" && "Notification" in window;
};

// Request permission for notifications and return if it was granted
export const checkNotificationPermission = async (): Promise<boolean> => {
  // numa extensao a permissao "notifications" e concedida na instalacao,
  // nao existe prompt de runtime para pedir
  if (isExtension) return true;

  if (!isBrowserNotificationSupported()) return false;

  if (Notification.permission === "granted") return true;

  if (Notification.permission !== "denied") {
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }

  return false;
};

// Function to play the notification sound
export const playNotificationSound = (): Promise<void> => {
  if (typeof window === "undefined") return Promise.resolve();

  return new Promise((resolve) => {
    try {
      // Stop any previously playing notification sound
      if (window._notificationSoundInstance) {
        try {
          window._notificationSoundInstance.pause();
          window._notificationSoundInstance.currentTime = 0;
        } catch (err) {
          console.error("Error stopping previous notification sound:", err);
        }
      }

      // Get the notification volume setting
      let notificationVolume = 1; // Default to full volume (0-1 scale)

      try {
        const volumeSettings = localStorage.getItem("volume_settings");
        if (volumeSettings) {
          const settings = JSON.parse(volumeSettings);
          // Normalize volume from 0-100 to 0-1
          notificationVolume = Math.max(
            0,
            Math.min(1, settings.notificationVolume / 100)
          );
        }
      } catch (error) {
        console.error("Error getting notification volume setting:", error);
      }

      // Make sure the audio file path is correct
      const audio = new Audio("/sounds/notification.mp3");

      // Store reference to the audio instance
      window._notificationSoundInstance = audio;

      // Set the volume based on the settings
      audio.volume = notificationVolume;

      // Preload the audio
      audio.preload = "auto";

      // Add event listeners to handle success and failure
      audio.addEventListener("canplaythrough", () => {
        // Play the audio when it's ready
        audio
          .play()
          .then(() => {
            console.log("Notification sound played successfully");
            resolve();
          })
          .catch((error) => {
            console.error("Failed to play notification sound:", error);
            resolve(); // Resolve anyway to not block execution
          });
      });

      audio.addEventListener("error", (e) => {
        console.error("Error loading notification sound:", e);
        resolve(); // Resolve anyway to not block execution
      });

      // Set a timeout in case the audio fails to load
      setTimeout(() => {
        resolve();
      }, 3000);
    } catch (error) {
      console.error("Error setting up notification sound:", error);
      resolve(); // Resolve anyway to not block execution
    }
  });
};

// Send a browser notification
export const sendNotification = async (
  title: string,
  options: NotificationOptions = {},
  playSound: boolean = true
): Promise<boolean> => {
  try {
    // Dentro da extensao as notificacoes passam pelo service worker: o id fixo
    // (vindo de `tag`) faz o Chrome substituir a notificacao anterior em vez de
    // empilhar, entao pagina e background nunca geram duas para o mesmo evento.
    if (isExtension) {
      if (playSound) {
        await playNotificationSound();
      }

      await notifyViaBackground({
        id: options.tag ? `ristretto:${options.tag}` : undefined,
        title,
        body: options.body ?? "",
        requireInteraction: options.requireInteraction ?? false,
      });

      return true;
    }

    if (!isBrowserNotificationSupported()) return false;

    // Check permission
    const hasPermission = await checkNotificationPermission();
    if (!hasPermission) return false;

    // Play notification sound if enabled
    if (playSound) {
      await playNotificationSound();
    }

    // Display notification
    const notification = new Notification(title, {
      icon: "/icon.png",
      ...options,
    });

    // Handle notification click
    notification.onclick = () => {
      window.focus();
      notification.close();
    };

    // Automatically close after 10 seconds, unless requireInteraction is true
    if (!options.requireInteraction) {
      setTimeout(() => notification.close(), 10000);
    }

    return true;
  } catch (error) {
    console.error("Error sending notification:", error);
    return false;
  }
};

// Send habit reminder notification
export const sendHabitReminderNotification = async (
  habitName: string
): Promise<void> => {
  const settings = getNotificationSettings();

  // Always display toast
  toast.info(translate("notif.habitReminder"), {
    description: translate("notif.habitReminderBody", { habit: habitName }),
  });

  // If notifications are enabled, also send browser notification
  if (settings.enabled && settings.habitReminders) {
    try {
      // Request permission again if necessary
      const hasPermission = await checkNotificationPermission();

      if (!hasPermission) {
        console.log("Notification permission not granted");
        return;
      }

      // Play notification sound
      await playNotificationSound();

      // Send browser notification
      await sendNotification(
        translate("notif.habitReminder"),
        {
          body: translate("notif.habitReminderBody", { habit: habitName }),
          tag: "habit-reminder",
          requireInteraction: true, // Requires user interaction to close
        },
        false // Don't play the sound again, since it was played above
      );

      console.log(`Notification sent for habit: ${habitName}`);
    } catch (error) {
      console.error("Error sending habit notification:", error);
    }
  }
};

// Send pomodoro notification
export const sendPomodoroNotification = async (
  type: "work" | "break" | "longBreak",
  duration: number
): Promise<void> => {
  const settings = getNotificationSettings();

  const messages = {
    work: {
      title: translate("notif.pomodoroDone"),
      body: translate("notif.pomodoroDoneBody", { minutes: Math.round(duration) }),
    },
    break: {
      title: translate("notif.breakDone"),
      body: translate("notif.breakDoneBody"),
    },
    longBreak: {
      title: translate("notif.longBreakDone"),
      body: translate("notif.longBreakDoneBody"),
    },
  };

  const { title, body } = messages[type];

  // Always display toast
  toast.info(title, { description: body });

  // If notifications are enabled, also send browser notification
  if (settings.enabled && settings.pomodoroNotifications) {
    // Don't play notification sound for pomodoro notifications
    // The alarm sound is already handled by the pomodoro-timer component

    await sendNotification(
      title,
      {
        body,
        tag: "pomodoro",
        requireInteraction: type === "work", // Notificações de trabalho requerem interação
      },
      false // Don't play sound in sendNotification
    );
  }
};

// Reset notification settings to default
export const resetNotificationSettings = (): void => {
  if (typeof window === "undefined") return;

  try {
    // Default settings with notifications enabled
    const defaultSettings = {
      enabled: true,
      habitReminders: true,
      pomodoroNotifications: true,
    };

    // Remove any existing settings first
    localStorage.removeItem("notification_settings");

    // Save the default settings
    localStorage.setItem(
      "notification_settings",
      JSON.stringify(defaultSettings)
    );

    // Trigger the event to notify components
    window.dispatchEvent(
      new CustomEvent("notification_settings_changed", {
        detail: defaultSettings,
      })
    );

    console.log("Notification settings reset to defaults:", defaultSettings);
  } catch (error) {
    console.error("Failed to reset notification settings:", error);
  }
};
