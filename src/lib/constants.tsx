import React from "react";
import type { LucideIcon } from "lucide-react";
import {
  ListTodo,
  Kanban,
  Timer,
  FileText,
  PlayCircle,
  PenTool,
  Settings,
  CalendarCheck,
} from "lucide-react";
import { formatShortcut } from "./utils";
import { translate, type TranslationKey } from "./i18n";

export type AppId =
  | "todo"
  | "kanban"
  | "pomodoro"
  | "habit"
  | "notepad"
  | "draw"
  | "youtube"
  | "settings";
export type SettingsTab =
  "about" | "general" | "dock" | "wallpaper" | "appearance" | "shortcuts";

export interface AppMenuItem {
  id: AppId;
  /** Chave de tradução; use `translate(item.labelKey)` ou `t(item.labelKey)`. */
  labelKey: TranslationKey;
  /** Rótulo já traduzido no idioma atual — conveniência para contextos sem hook. */
  readonly label: string;
  icon: React.ReactNode;
  shortcutKey: string;
  /**
   * The shortcut text to display, will be generated dynamically
   * for cross-platform compatibility
   */
  getShortcutText?: () => string;
}

const createIcon = (Icon: LucideIcon) => <Icon className="h-6 w-6" />;

/**
 * `label` é lido em lugares sem hook (aria-label do dock, títulos de janela).
 * Como getter, ele sempre devolve o texto no idioma atual.
 */
const withLabel = (item: Omit<AppMenuItem, "label">): AppMenuItem =>
  Object.defineProperty(item as AppMenuItem, "label", {
    get: () => translate(item.labelKey),
    enumerable: true,
  });

export const APP_ITEMS: AppMenuItem[] = [
  withLabel({
    id: "todo",
    labelKey: "app.todo",
    icon: createIcon(ListTodo),
    shortcutKey: "1",
    getShortcutText: () => formatShortcut("1"),
  }),
  withLabel({
    id: "kanban",
    labelKey: "app.kanban",
    icon: createIcon(Kanban),
    shortcutKey: "2",
    getShortcutText: () => formatShortcut("2"),
  }),
  withLabel({
    id: "habit",
    labelKey: "app.habit",
    icon: createIcon(CalendarCheck),
    shortcutKey: "3",
    getShortcutText: () => formatShortcut("3"),
  }),
  withLabel({
    id: "pomodoro",
    labelKey: "app.pomodoro",
    icon: createIcon(Timer),
    shortcutKey: "4",
    getShortcutText: () => formatShortcut("4"),
  }),
  withLabel({
    id: "notepad",
    labelKey: "app.notepad",
    icon: createIcon(FileText),
    shortcutKey: "5",
    getShortcutText: () => formatShortcut("5"),
  }),
  withLabel({
    id: "draw",
    labelKey: "app.draw",
    icon: createIcon(PenTool),
    shortcutKey: "6",
    getShortcutText: () => formatShortcut("6"),
  }),
  withLabel({
    id: "youtube",
    labelKey: "app.youtube",
    icon: createIcon(PlayCircle),
    shortcutKey: "7",
    getShortcutText: () => formatShortcut("7"),
  }),
];

export const SETTINGS_APP: AppMenuItem = withLabel({
  id: "settings",
  labelKey: "app.settings",
  icon: createIcon(Settings),
  shortcutKey: "0",
  getShortcutText: () => formatShortcut("0"),
});
