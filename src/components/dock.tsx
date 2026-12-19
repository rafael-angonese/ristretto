"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  memo,
  useRef,
} from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  APP_ITEMS,
  SETTINGS_APP,
  type AppMenuItem,
  type AppId,
} from "@/lib/constants";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "next-themes";
import { useDockApps } from "@/hooks/use-dock-apps";
import { useT } from "@/lib/i18n";

type DockProps = {
  openApp: (appId: AppId) => void;
  openSettings: () => void;
  openSettingsTab?: (tab: string) => void;
  closeApp: (appId: AppId) => void;
  activeApps: AppId[];
  minimizedApps: Set<string>;
};

// Constants for magnification effect
const ICON_SIZE = 48; // Base size in pixels
const MAGNIFICATION = 1.5; // How much to scale on hover
const MAGNET_DISTANCE = 100; // How far away the icons start to get affected

const DockItem = memo(
  ({
    app,
    isActive,
    isMinimized,
    mouseX,
    index,
    totalItems,
    onClick,
    onClose,
  }: {
    app: AppMenuItem;
    isActive: boolean;
    isMinimized: boolean;
    mouseX: number;
    index: number;
    totalItems: number;
    onClick: () => void;
    onClose: () => void;
  }) => {
    const { t } = useT();
    const [tooltipOpen, setTooltipOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const itemRef = React.useRef<HTMLDivElement>(null);
    const [itemPosition, setItemPosition] = useState(0);

    const { resolvedTheme } = useTheme();
    const isLightTheme = resolvedTheme === "light";

    // Calculate distance from mouse to determine scale
    const distance = useMotionValue(0);

    // Update distance whenever mouseX changes
    useEffect(() => {
      distance.set(Math.abs(mouseX - itemPosition));
    }, [mouseX, itemPosition, distance]);

    const scale = useTransform(
      distance,
      [0, MAGNET_DISTANCE],
      [MAGNIFICATION, 1]
    );

    // Add spring physics for smooth animation
    const springScale = useSpring(scale, {
      damping: 20,
      stiffness: 350,
    });

    // Calculate this item's position for magnification effect
    useEffect(() => {
      if (!itemRef.current) return;
      const rect = itemRef.current.getBoundingClientRect();
      setItemPosition(rect.left + rect.width / 2);
    }, []);

    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      },
      [onClick]
    );

    // Get the formatted shortcut text for the current platform
    const shortcutText = app.getShortcutText ? app.getShortcutText() : "";

    return (
      <Tooltip open={tooltipOpen && !menuOpen} onOpenChange={setTooltipOpen}>
        <TooltipTrigger asChild>
          <motion.div
            ref={itemRef}
            style={{ scale: springScale }}
            onMouseEnter={() => {
              setTooltipOpen(true);
              setIsHovered(true);
            }}
            onMouseLeave={() => {
              setTooltipOpen(false);
              setIsHovered(false);
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              setTooltipOpen(false);
              setMenuOpen(true);
            }}
            className="relative flex items-center justify-center"
            initial={{ opacity: 0, y: 20 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: {
                delay: 0.03 * index,
                type: "spring",
                stiffness: 400,
                damping: 25,
              },
            }}
            whileTap={{ scale: 0.9 }}
          >
            <motion.div
              className={cn(
                "relative flex items-center justify-center w-12 h-12 p-0 rounded-xl transition-all duration-150",
                isLightTheme
                  ? "bg-white/80 backdrop-blur-md shadow-xs border border-gray-200/30"
                  : "bg-zinc-800/80 backdrop-blur-md shadow-xs border border-zinc-700/30",
                isActive && isLightTheme && "ring-1 ring-primary/40",
                isActive && !isLightTheme && "border-primary/40",
                isMinimized && "opacity-60"
              )}
              whileHover={{
                y: -8,
                transition: { type: "spring", stiffness: 500, damping: 20 },
              }}
              whileTap={{ y: -2 }}
            >
              <Button
                size="icon"
                variant="ghost"
                className={cn(
                  "w-full h-full p-0 transition-colors duration-150",
                  "flex items-center justify-center"
                )}
                aria-label={`Open ${app.label}${
                  shortcutText ? ` (${shortcutText})` : ""
                }`}
                onClick={() => {
                  onClick();
                  setTooltipOpen(false);
                }}
                onKeyDown={handleKeyDown}
                tabIndex={0}
              >
                <motion.div
                  animate={{
                    rotate: isHovered && !isActive ? [0, -5, 5, -5, 5, 0] : 0,
                    transition: { duration: 0.5, ease: "easeInOut" },
                  }}
                  className={cn(
                    "transition-all duration-200",
                    isLightTheme ? "text-foreground" : "text-foreground",
                    isHovered && "text-primary",
                    isActive && "text-primary scale-110"
                  )}
                >
                  {app.icon}
                </motion.div>
              </Button>
            </motion.div>
            <AnimatePresence>
              {(isActive || isHovered) && (
                <motion.div
                  className={cn(
                    "absolute -bottom-1.5 rounded-full",
                    isActive
                      ? "h-2 w-2.5 bg-primary"
                      : "h-1.5 w-1.5 bg-primary/70",
                    isMinimized && "opacity-60"
                  )}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{
                    scale: 1,
                    opacity: 1,
                    transition: {
                      type: "spring",
                      stiffness: 500,
                      damping: 25,
                    },
                  }}
                  exit={{ scale: 0, opacity: 0 }}
                  layoutId={isActive ? `dot-${app.id}` : undefined}
                />
              )}
            </AnimatePresence>

            {/*
              Mesmo menu do dock flutuante: abrir quando está fechado, fechar
              quando está aberto. A âncora invisível cobre o ícone para o menu
              nascer colado nele — o gatilho do Radix não pode ser o próprio
              botão, senão o clique esquerdo abriria o menu em vez do app.
            */}
            <DropdownMenu
              open={menuOpen}
              onOpenChange={setMenuOpen}
              modal={false}
            >
              <DropdownMenuTrigger asChild>
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="center"
                sideOffset={12}
                className="min-w-32"
              >
                {isActive ? (
                  <DropdownMenuItem
                    onSelect={onClose}
                    className="text-destructive focus:text-destructive"
                  >
                    {t("common.close")}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={onClick}>
                    {t("common.open")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </motion.div>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          className="flex items-center gap-4 px-3 py-1.5 text-sm"
          sideOffset={8}
        >
          <span
            className={cn(
              "text-xs",
              isActive ? "font-semibold" : "font-medium"
            )}
          >
            {app.label}
            {isMinimized && " (Minimized)"}
          </span>
          {shortcutText && (
            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border px-1.5 font-mono text-[10px] font-medium">
              <span className="text-xs">{shortcutText}</span>
            </kbd>
          )}
        </TooltipContent>
      </Tooltip>
    );
  }
);

DockItem.displayName = "DockItem";

export function Dock({
  openApp,
  openSettings,
  openSettingsTab,
  closeApp,
  activeApps,
  minimizedApps,
}: DockProps) {
  const [mouseX, setMouseX] = useState(0);
  const dockRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const isLightTheme = resolvedTheme === "light";

  // a mesma escolha vale para o dock flutuante
  const { visible } = useDockApps();

  const dockApps = useMemo(() => {
    const porId = new Map(
      [...APP_ITEMS, SETTINGS_APP].map((app) => [app.id, app])
    );

    return visible.flatMap((appId) => porId.get(appId) ?? []);
  }, [visible]);

  // Track mouse position for magnification effect
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (dockRef.current) {
      const rect = dockRef.current.getBoundingClientRect();
      setMouseX(e.clientX - rect.left);
    }
  }, []);

  // Reset mouse position when mouse leaves the dock
  const handleMouseLeave = useCallback(() => {
    setMouseX(0);
  }, []);

  // The keyboard navigation handler
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey) {
      if (e.key === SETTINGS_APP.shortcutKey) {
        e.preventDefault();
        if (openSettingsTab) {
          openSettingsTab("general");
        } else {
          openSettings();
        }
        return;
      }

      // O atalho vem do próprio app, não da posição no dock: assim remover um
      // app não reatribui o número dos outros.
      const appItem = APP_ITEMS.find((item) => item.shortcutKey === e.key);
      if (appItem) {
        e.preventDefault();
        openApp(appItem.id);
      }
    }
  };

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openApp, openSettings, openSettingsTab]);

  if (dockApps.length === 0) return null;

  return (
    <div
      className="fixed bottom-6 left-0 right-0 flex justify-center items-center"
      style={{ zIndex: 9000 }}
    >
      <TooltipProvider>
        <motion.div
          className={cn(
            "p-2 rounded-2xl backdrop-blur-lg border shadow-lg",
            isLightTheme
              ? "bg-background/20 border-border"
              : "bg-background/20 border-border"
          )}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            type: "spring",
            stiffness: 400,
            damping: 25,
            delay: 0.3,
          }}
        >
          <motion.div
            className="flex items-center gap-2"
            ref={dockRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            layoutId="dock"
            layout
          >
            {dockApps.map((app, index) => (
              <DockItem
                key={app.id}
                app={app}
                isActive={activeApps.includes(app.id)}
                isMinimized={minimizedApps.has(app.id)}
                mouseX={mouseX}
                index={index}
                totalItems={dockApps.length}
                onClick={() => {
                  if (app.id === SETTINGS_APP.id) {
                    if (openSettingsTab) {
                      openSettingsTab("general");
                    } else {
                      openSettings();
                    }
                  } else {
                    openApp(app.id);
                  }
                }}
                onClose={() => closeApp(app.id)}
              />
            ))}
          </motion.div>
        </motion.div>
      </TooltipProvider>
    </div>
  );
}
