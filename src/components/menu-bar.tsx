"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Coffee, Star } from "lucide-react";
import { Github, Linkedin } from "@/components/brand/social-icons";
import { RistrettoGlyph } from "@/components/brand/ristretto-logo";
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger,
} from "@/components/ui/menubar";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { AppId, APP_ITEMS, SETTINGS_APP } from "@/lib/constants";
import { LINKS, openExternal, storeReviewUrl } from "@/lib/links";
import { useT } from "@/lib/i18n";
import type { TranslationKey } from "@/lib/i18n";

type MenuBarProps = {
  openApp: (appId: AppId) => void;
  activeApps: AppId[];
  className?: string;
};

export function MenuBar({ openApp, activeApps, className }: MenuBarProps) {
  const { t } = useT();

  const [dateTime, setDateTime] = useState(() => {
    const now = new Date();
    const weekday = now.toLocaleDateString([], { weekday: "short" });
    const day = now.getDate();
    const month = now.toLocaleDateString([], { month: "short" });
    const hour = now.getHours();
    const minute = now.getMinutes().toString().padStart(2, "0");
    const period = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;

    return `${weekday} ${day} ${month} ${hour12}:${minute}${period}`;
  });

  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();
      const weekday = now.toLocaleDateString([], { weekday: "short" });
      const day = now.getDate();
      const month = now.toLocaleDateString([], { month: "short" });
      const hour = now.getHours();
      const minute = now.getMinutes().toString().padStart(2, "0");
      const period = hour >= 12 ? "PM" : "AM";
      const hour12 = hour % 12 || 12;

      setDateTime(`${weekday} ${day} ${month} ${hour12}:${minute}${period}`);
    };

    const timer = setInterval(updateDateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleKeyPress = useCallback(
    (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey) {
        // Handle settings shortcut
        if (e.key === SETTINGS_APP.shortcutKey) {
          e.preventDefault();
          openApp(SETTINGS_APP.id);
          return;
        }

        // Handle app shortcuts
        const appItem = APP_ITEMS.find((item) => item.shortcutKey === e.key);
        if (appItem) {
          e.preventDefault();
          openApp(appItem.id);
        }
      }
    },
    [openApp]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [handleKeyPress]);

  const reviewUrl = storeReviewUrl();

  /** Redes e apoio: mesma lista da aba Apoio, só que enxuta. */
  const links: { key: TranslationKey; icon: React.ReactNode; url: string }[] = [
    {
      key: "support.github",
      icon: <Github className="h-4 w-4" />,
      url: LINKS.github,
    },
    {
      key: "support.linkedin",
      icon: <Linkedin className="h-4 w-4" />,
      url: LINKS.linkedin,
    },
    {
      key: "support.coffee",
      icon: <Coffee className="h-4 w-4" />,
      url: LINKS.coffee,
    },
    ...(reviewUrl
      ? [
          {
            key: "support.rate" as TranslationKey,
            icon: <Star className="h-4 w-4" />,
            url: reviewUrl,
          },
        ]
      : []),
  ];

  return (
    <motion.div
      className={cn(
        "fixed top-0 left-0 right-0 h-7 bg-background/60 backdrop-blur-xl",
        "border-b border-border flex items-center justify-between px-4",
        "z-9999",
        className
      )}
      initial={{ y: -10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{
        duration: 0.3,
        type: "spring",
        stiffness: 300,
        damping: 30,
      }}
    >
      <div className="flex items-center space-x-2">
        <Menubar className="h-auto border-none bg-transparent p-0 shadow-none">
          <MenubarMenu>
            <MenubarTrigger className="h-5 px-2 text-xs hover:bg-accent/50 transition-colors focus:bg-accent/70">
              <div className="flex items-center">
                <RistrettoGlyph className="h-4 w-4" title="Ristretto" />
              </div>
            </MenubarTrigger>
            <MenubarContent
              className="bg-popover/90 backdrop-blur-md rounded-md border border-border mt-1 p-1"
              align="start"
              sideOffset={4}
              alignOffset={-4}
            >
              {/* Apps — mesma lista do dock e do command palette */}
              {APP_ITEMS.map((app) => (
                <MenubarItem
                  key={app.id}
                  className="text-xs focus:bg-accent focus:text-accent-foreground hover:bg-accent/50 px-2 py-1.5 rounded-sm"
                  onClick={() => openApp(app.id)}
                >
                  {t(app.labelKey)}
                  {app.getShortcutText && (
                    <MenubarShortcut>{app.getShortcutText()}</MenubarShortcut>
                  )}
                </MenubarItem>
              ))}

              <MenubarSeparator />

              {/* Settings */}
              <MenubarItem
                onClick={() => openApp(SETTINGS_APP.id)}
                className={cn(
                  "text-xs flex items-center justify-between gap-2 px-2 py-1.5",
                  "cursor-pointer rounded-sm",
                  "hover:bg-accent/50 focus:bg-accent focus:text-accent-foreground",
                  activeApps.includes(SETTINGS_APP.id) &&
                    "text-primary font-medium"
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="h-4 w-4 text-primary/70 group-hover:text-primary overflow-hidden flex items-center justify-center">
                    <span className="scale-[0.67] transform-gpu">
                      {SETTINGS_APP.icon}
                    </span>
                  </span>
                  <span>{t(SETTINGS_APP.labelKey)}</span>
                </div>
                {SETTINGS_APP.getShortcutText && (
                  <MenubarShortcut>
                    {SETTINGS_APP.getShortcutText()}
                  </MenubarShortcut>
                )}
              </MenubarItem>

              <MenubarSeparator />

              {links.map((link) => (
                <MenubarItem
                  key={link.key}
                  onClick={() => openExternal(link.url)}
                  className="text-xs focus:bg-accent focus:text-accent-foreground hover:bg-accent/50 cursor-pointer px-2 py-1.5 rounded-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-4 w-4 text-primary/70 group-hover:text-primary">
                      {link.icon}
                    </span>
                    <span>{t(link.key)}</span>
                  </div>
                </MenubarItem>
              ))}
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>

      <div className="flex items-center space-x-3">
        <span className="text-xs font-medium">{dateTime}</span>
      </div>
    </motion.div>
  );
}
