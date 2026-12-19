"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { SettingsWallpaperTab } from "./settings/SettingsWallpaperTab";
import { SettingsAppearanceTab } from "./settings/SettingsAppearanceTab";
import { SettingsAboutTab } from "./settings/SettingsAboutTab";
import { SettingsGeneralTab } from "./settings/SettingsGeneralTab";
import { SettingsDockTab } from "./settings/SettingsDockTab";
import { SettingsShortcutsTab } from "./settings/SettingsShortcutsTab";
import { motion, AnimatePresence } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useHotkeys } from "react-hotkeys-hook";

// Types
interface SettingsProps {
  wallpaper: string;
  setWallpaper: (wallpaper: string) => void;
  font: string;
  setFont: (font: string) => void;
  theme: string;
  setTheme: (theme: string) => void;
  initialTab?: TabValue;
}

type TabValue =
  "general" | "dock" | "wallpaper" | "appearance" | "shortcuts" | "about";

// Constants
interface SettingsState {
  isLoading: boolean;
  error: string | null;
}

const useSettingsState = () => {
  const [state, setState] = useState<SettingsState>({
    isLoading: false,
    error: null,
  });

  const { setTheme } = useTheme();

  useHotkeys("meta+1", () => setTheme("system"), { preventDefault: true });
  useHotkeys("meta+2", () => setTheme("light"), { preventDefault: true });
  useHotkeys("meta+3", () => setTheme("dark"), { preventDefault: true });

  return state;
};

export function Settings({
  wallpaper,
  setWallpaper,
  font: propFont,
  setFont,
  theme: propTheme,
  setTheme: setPropTheme,
  initialTab = "general",
}: SettingsProps) {
  const { theme, setTheme } = useTheme();
  const { t } = useT();
  const [tab, setTab] = useState<TabValue>(initialTab);

  const { isLoading, error } = useSettingsState();

  // Handle settings tab events
  useEffect(() => {
    const handler = (e: CustomEvent<TabValue>) => {
      if (e.detail) setTab(e.detail);
    };
    window.addEventListener("open-settings-tab", handler as EventListener);
    return () =>
      window.removeEventListener("open-settings-tab", handler as EventListener);
  }, []);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-[200px] w-full" />
        <Skeleton className="h-8 w-3/4" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" className="m-6">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <TooltipProvider>
      <motion.div
        className="h-full relative"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Tabs
          value={tab}
          onValueChange={(value: string) => setTab(value as TabValue)}
          className="flex flex-col h-full"
        >
          <TabsList className="grid grid-cols-6 bg-muted/30 backdrop-blur-xs">
            <TabsTrigger
              value="general"
              className="data-[state=active]:bg-background/70"
              aria-label={`${t("settings.tab.general")}`}
            >
              {t("settings.tab.general")}
            </TabsTrigger>
            <TabsTrigger
              value="dock"
              className="data-[state=active]:bg-background/70"
              aria-label={`${t("settings.tab.dock")}`}
            >
              {t("settings.tab.dock")}
            </TabsTrigger>
            <TabsTrigger
              value="wallpaper"
              className="data-[state=active]:bg-background/70"
              aria-label={`${t("settings.tab.wallpaper")} (⌘+1)`}
            >
              {t("settings.tab.wallpaper")}
            </TabsTrigger>
            <TabsTrigger
              value="appearance"
              className="data-[state=active]:bg-background/70"
              aria-label={`${t("settings.tab.appearance")} (⌘+2)`}
            >
              {t("settings.tab.appearance")}
            </TabsTrigger>
            <TabsTrigger
              value="shortcuts"
              className="data-[state=active]:bg-background/70"
              aria-label={`${t("settings.tab.shortcuts")}`}
            >
              {t("settings.tab.shortcuts")}
            </TabsTrigger>
            <TabsTrigger
              value="about"
              className="data-[state=active]:bg-background/70"
              aria-label={t("settings.tab.about")}
            >
              {t("settings.tab.about")}
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[calc(100%-40px)]">
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <TabsContent value="general" className="p-6">
                  <SettingsGeneralTab />
                </TabsContent>
                <TabsContent value="dock" className="p-6">
                  <SettingsDockTab />
                </TabsContent>
                <TabsContent value="wallpaper" className="p-6">
                  <SettingsWallpaperTab
                    wallpaper={wallpaper}
                    setWallpaper={setWallpaper}
                  />
                </TabsContent>
                <TabsContent value="appearance" className="space-y-10 p-4">
                  <SettingsAppearanceTab
                    font={propFont}
                    setFont={setFont}
                    theme={theme || "dark"}
                    setTheme={setTheme}
                    setSystemTheme={setPropTheme}
                  />
                </TabsContent>
                <TabsContent value="shortcuts" className="p-6">
                  <SettingsShortcutsTab />
                </TabsContent>
                <TabsContent value="about" className="p-6">
                  <SettingsAboutTab />
                </TabsContent>
              </motion.div>
            </AnimatePresence>
          </ScrollArea>
        </Tabs>
      </motion.div>
    </TooltipProvider>
  );
}
