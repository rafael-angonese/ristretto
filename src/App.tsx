import { type AppWindow as AppWindowType } from "@/types/window";
import {
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
  lazy,
  Suspense,
} from "react";
import { AnimatePresence } from "framer-motion";
import { Desktop } from "@/components/desktop";
import { AppWindow } from "@/components/app-window";
import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  useWallpaperAdjustments,
  wallpaperBleedPx,
  wallpaperFilterCss,
} from "@/lib/wallpaper-adjustments";
import { type SettingsTab, type AppId } from "@/lib/constants";
import { useTheme } from "next-themes";
import { LoadingFallback } from "@/components/ui/loading-fallback";
import { CommandPalette } from "@/components/command-palette";
import { WallpaperCredit } from "@/components/wallpaper-credit";
import { DockInvite } from "@/components/dock-invite";
import {
  CUSTOM_WALLPAPERS_STORAGE_KEY,
  DEFAULT_RANDOM_SETTINGS,
  DEFAULT_WALLPAPER,
  RANDOM_WALLPAPER_STORAGE_KEY,
  isLegacyWallpaper,
  pickRandomWallpaper,
  wallpaperBackgroundImage,
  type RandomWallpaperSettings,
} from "@/lib/wallpapers";

// Lazy load das janelas: a nova aba precisa pintar rapido
const TodoApp = lazy(() =>
  import("@/components/apps/todo-app").then((mod) => ({ default: mod.TodoApp }))
);
const PomodoroTimer = lazy(() =>
  import("@/components/apps/pomodoro-timer").then((mod) => ({
    default: mod.PomodoroTimer,
  }))
);
const Settings = lazy(() =>
  import("@/components/settings").then((mod) => ({ default: mod.Settings }))
);
const Dock = lazy(() =>
  import("@/components/dock").then((mod) => ({ default: mod.Dock }))
);
const MenuBar = lazy(() =>
  import("@/components/menu-bar").then((mod) => ({ default: mod.MenuBar }))
);
const Notepad = lazy(() =>
  import("@/components/apps/notepad").then((mod) => ({ default: mod.Notepad }))
);
const KanbanBoard = lazy(() => import("@/components/apps/kanban/KanbanBoard"));
const YouTubePlayer = lazy(() =>
  import("@/components/apps/youtube-player").then((mod) => ({
    default: mod.YouTubePlayer,
  }))
);
const HabitTracker = lazy(() =>
  import("@/components/apps/habit-tracker").then((mod) => ({
    default: mod.HabitTracker,
  }))
);
const DrawBoardApp = lazy(() =>
  import("@/components/apps/draw").then((mod) => ({
    default: mod.DrawBoardApp,
  }))
);

const DEFAULT_WINDOW_SIZES = {
  default: { width: 700, height: 500 },
  kanban: { width: 1000, height: 600 },
  youtube: { width: 580, height: 700 },
  pomodoro: { width: 700, height: 550 },
  notepad: { width: 800, height: 650 },
  draw: { width: 1000, height: 680 },
  habit: { width: 450, height: 800 },
  settings: { width: 850, height: 650 },
} as const;

const APP_TITLES = {
  todo: "Tasks",
  kanban: "Kanban",
  pomodoro: "Focus Timer",
  notepad: "Notes",
  draw: "Draw",
  youtube: "Mini Player",
  settings: "Settings",
  habit: "Habit Tracker",
} as const;

type AppTitleKey = keyof typeof APP_TITLES;

interface WindowState extends Omit<AppWindowType, "id"> {
  id: AppId;
}

function useWindowManager() {
  const [windows, setWindows] = useLocalStorage<WindowState[]>("windows", []);
  const windowsRef = useRef<WindowState[]>(windows);
  const [minimizedWindows, setMinimizedWindows] = useState<Set<string>>(
    new Set()
  );

  useEffect(() => {
    windowsRef.current = windows;
  }, [windows]);

  // Sons ambiente saíram do app: limpa a janela e as chaves que sobraram de
  // instalações antigas, senão o workspace restaura uma janela vazia.
  useEffect(() => {
    for (const key of [
      "ambient-sound-volumes",
      "ambient-master-volume",
      "sound-mixes",
    ]) {
      localStorage.removeItem(key);
    }

    setWindows((prev) => prev.filter((w) => (w.id as string) !== "ambient"));
  }, [setWindows]);

  const resetAllWindows = useCallback(() => {
    setWindows([]);
    setMinimizedWindows(new Set());
    localStorage.removeItem("windows");
  }, [setWindows]);

  const bringToFront = useCallback(
    (appId: AppId) => {
      setWindows((prev) => {
        const appWindow = prev.find((w) => w.id === appId);
        if (!appWindow) return prev;

        const windowsWithoutApp = prev.filter((w) => w.id !== appId);
        return [...windowsWithoutApp, appWindow];
      });
    },
    [setWindows]
  );

  const minimizeApp = useCallback((appId: AppId) => {
    setMinimizedWindows((prev) => {
      const next = new Set(prev);
      next.add(appId);
      return next;
    });
  }, []);

  const openApp = useCallback(
    (appId: AppId) => {
      const currentWindows = windowsRef.current;

      if (minimizedWindows.has(appId)) {
        setMinimizedWindows((prev) => {
          const next = new Set(prev);
          next.delete(appId);
          return next;
        });

        setTimeout(() => {
          bringToFront(appId);
        }, 10);

        return;
      }

      if (currentWindows.some((w) => w.id === appId)) {
        // já aberto: se está na frente, o clique minimiza — mesmo
        // comportamento de uma barra de tarefas
        const naFrente = currentWindows[currentWindows.length - 1]?.id === appId;

        if (naFrente) minimizeApp(appId);
        else bringToFront(appId);

        return;
      }

      if (appId in APP_TITLES) {
        const zIndex = currentWindows.length;
        const titleKey = appId as AppTitleKey;
        const defaultSize =
          DEFAULT_WINDOW_SIZES[titleKey as keyof typeof DEFAULT_WINDOW_SIZES] ||
          DEFAULT_WINDOW_SIZES.default;

        setWindows((prev) => [
          ...prev,
          {
            id: appId,
            position: { x: 50 + zIndex * 20, y: 50 + zIndex * 20 },
            size: defaultSize,
          },
        ]);
      }
    },
    [setWindows, minimizedWindows, bringToFront, minimizeApp]
  );

  const closeApp = useCallback(
    (appId: AppId) => {
      try {
        setWindows((prev) => prev.filter((w) => w.id !== appId));
        setMinimizedWindows((prev) => {
          const next = new Set(prev);
          next.delete(appId);
          return next;
        });
      } catch (error) {
        console.error("Error closing app:", error);
      }
    },
    [setWindows]
  );

  const updateWindow = useCallback(
    (
      appId: AppId,
      position: { x: number; y: number },
      size: { width: number; height: number }
    ) => {
      setWindows((prev) =>
        prev.map((w) => (w.id === appId ? { ...w, position, size } : w))
      );
    },
    [setWindows]
  );

  return {
    windows,
    openApp,
    closeApp,
    bringToFront,
    updateWindow,
    resetAllWindows,
    minimizeApp,
    minimizedWindows,
    setMinimizedWindows,
  };
}

export function App() {
  const [wallpaper, setWallpaper] = useLocalStorage(
    "wallpaper",
    DEFAULT_WALLPAPER
  );
  const [customWallpapers] = useLocalStorage<string[]>(
    CUSTOM_WALLPAPERS_STORAGE_KEY,
    []
  );
  const [randomWallpaper] = useLocalStorage<RandomWallpaperSettings>(
    RANDOM_WALLPAPER_STORAGE_KEY,
    DEFAULT_RANDOM_SETTINGS
  );
  const [font, setFont] = useLocalStorage("font", "font-satoshi");
  const { adjustments } = useWallpaperAdjustments();
  const { theme = "system", setTheme } = useTheme();
  const settingsTabRef = useRef<SettingsTab | null>(null);

  /**
   * O papel da abertura, quando não é o que está salvo. Sai no primeiro render
   * e não num efeito: a aba pintaria o papel anterior por um quadro antes de
   * trocar.
   */
  const [drawnWallpaper, setDrawnWallpaper] = useState(() => {
    if (randomWallpaper.enabled) {
      return pickRandomWallpaper(
        randomWallpaper.scope,
        customWallpapers,
        wallpaper
      );
    }

    // uma das fotos embutidas que saíram da extensão: o arquivo não existe mais
    return isLegacyWallpaper(wallpaper) ? DEFAULT_WALLPAPER : null;
  });

  // gravado para os ajustes e as janelas flutuantes verem o mesmo papel; daqui
  // em diante quem manda é o localStorage, então o sorteio se apaga
  useEffect(() => {
    if (!drawnWallpaper) return;
    setWallpaper(drawnWallpaper);
    setDrawnWallpaper(null);
  }, [drawnWallpaper, setWallpaper]);

  const activeWallpaper = drawnWallpaper ?? wallpaper;

  const {
    windows,
    openApp,
    closeApp,
    bringToFront,
    updateWindow,
    resetAllWindows,
    minimizeApp,
    minimizedWindows,
  } = useWindowManager();

  const handleOpenApp = useCallback(
    (appId: AppId) => {
      openApp(appId);
    },
    [openApp]
  );

  const handleOpenSettingsTab = useCallback(
    (tab: SettingsTab) => {
      openApp("settings");
      settingsTabRef.current = tab;

      setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent("open-settings-tab", { detail: tab })
        );
      }, 300);
    },
    [openApp]
  );

  const getAppContent = useCallback(
    (appId: AppTitleKey) => {
      switch (appId) {
        case "todo":
          return (
            <Suspense fallback={<LoadingFallback variant="app" />}>
              <TodoApp />
            </Suspense>
          );
        case "kanban":
          return (
            <Suspense fallback={<LoadingFallback variant="app" />}>
              <KanbanBoard />
            </Suspense>
          );
        case "pomodoro":
          return (
            <Suspense fallback={<LoadingFallback variant="app" />}>
              <PomodoroTimer />
            </Suspense>
          );
        case "notepad":
          return (
            <Suspense fallback={<LoadingFallback variant="app" />}>
              <Notepad />
            </Suspense>
          );
        case "youtube":
          return (
            <Suspense fallback={<LoadingFallback variant="app" />}>
              <YouTubePlayer />
            </Suspense>
          );
        case "habit":
          return (
            <Suspense fallback={<LoadingFallback variant="app" />}>
              <HabitTracker />
            </Suspense>
          );
        case "draw":
          return (
            <Suspense fallback={<LoadingFallback variant="app" />}>
              <DrawBoardApp />
            </Suspense>
          );
        case "settings":
          return (
            <Suspense fallback={<LoadingFallback variant="app" />}>
              <Settings
                wallpaper={activeWallpaper}
                setWallpaper={setWallpaper}
                font={font}
                setFont={setFont}
                theme={theme}
                setTheme={setTheme}
                initialTab={settingsTabRef.current || "general"}
              />
            </Suspense>
          );
        default:
          return null;
      }
    },
    [activeWallpaper, setWallpaper, font, setFont, theme, setTheme]
  );

  const createUpdateHandler = useCallback(
    (winId: AppId) =>
      (
        pos: { x: number; y: number },
        sz: { width: number; height: number }
      ) => {
        updateWindow(winId, pos, sz);
      },
    [updateWindow]
  );

  const createCloseHandler = useCallback(
    (winId: AppId) => () => {
      closeApp(winId);
    },
    [closeApp]
  );

  const createFocusHandler = useCallback(
    (winId: AppId) => () => {
      bringToFront(winId);
    },
    [bringToFront]
  );

  const windowElements = useMemo(
    () =>
      windows.map((win, i) => {
        const appTitle = APP_TITLES[win.id as AppTitleKey] || win.id;

        return (
          <AppWindow
            key={win.id}
            id={win.id}
            title={appTitle}
            onClose={createCloseHandler(win.id)}
            onFocus={createFocusHandler(win.id)}
            onMinimize={() => minimizeApp(win.id)}
            isMinimized={minimizedWindows.has(win.id)}
            zIndex={i}
            position={win.position}
            size={win.size}
            onUpdate={createUpdateHandler(win.id)}
          >
            {getAppContent(win.id as AppTitleKey)}
          </AppWindow>
        );
      }),
    [
      windows,
      getAppContent,
      createCloseHandler,
      createFocusHandler,
      createUpdateHandler,
      minimizeApp,
      minimizedWindows,
    ]
  );

  const handleOpenSettings = useCallback(() => {
    openApp("settings");
  }, [openApp]);

  const closeAllApps = useCallback(() => {
    const openApps = windows.map((w) => w.id);
    const minimizedApps = Array.from(minimizedWindows) as AppId[];
    const allAppsToClose = [...new Set([...openApps, ...minimizedApps])];

    allAppsToClose.forEach((appId) => {
      closeApp(appId);
    });
  }, [windows, closeApp, minimizedWindows]);

  // Abre um app quando o service worker pede (clique numa notificacao, por exemplo)
  useEffect(() => {
    const pending = sessionStorage.getItem("ristretto:open-app");
    if (pending) {
      sessionStorage.removeItem("ristretto:open-app");
      openApp(pending as AppId);
    }

    if (typeof chrome === "undefined" || !chrome.runtime?.onMessage) return;

    const listener = (message: { type?: string; appId?: AppId }) => {
      if (message?.type === "ristretto:open-app" && message.appId) {
        openApp(message.appId);
      }
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [openApp]);

  const bleed = wallpaperBleedPx(adjustments);

  return (
    <div className={`${font} relative h-screen overflow-hidden`}>
      {/*
        O papel de parede mora numa camada própria, e não no fundo deste div,
        porque o filtro dos ajustes vale só para ele — no pai, o desfoque e o
        brilho pegariam a barra, as janelas e o dock junto.

        O transbordo compensa a borda que o desfoque esmaece; o `overflow-hidden`
        do pai recorta a sobra.
      */}
      <div
        aria-hidden
        className="absolute"
        style={{
          top: -bleed,
          right: -bleed,
          bottom: -bleed,
          left: -bleed,
          backgroundImage: wallpaperBackgroundImage(activeWallpaper),
          backgroundSize: "cover",
          backgroundPosition: "center",
          filter: wallpaperFilterCss(adjustments),
        }}
      />

      <Suspense>
        <MenuBar
          openApp={handleOpenApp}
          activeApps={windows.map((w) => w.id)}
        />
      </Suspense>

      <Desktop>
        <AnimatePresence>
          {windowElements}

        </AnimatePresence>
      </Desktop>

      <Suspense>
        <Dock
          openApp={handleOpenApp}
          openSettings={handleOpenSettings}
          openSettingsTab={handleOpenSettingsTab as (tab: string) => void}
          closeApp={closeApp}
          activeApps={windows.map((w) => w.id)}
          minimizedApps={minimizedWindows}
        />
      </Suspense>

      <CommandPalette
        openApp={handleOpenApp}
        openSettings={handleOpenSettings}
        openSettingsTab={handleOpenSettingsTab as (tab: string) => void}
        activeApps={windows.map((w) => w.id)}
        closeAllApps={closeAllApps}
        resetAllWindows={resetAllWindows}
      />

      <WallpaperCredit wallpaper={activeWallpaper} />

      <DockInvite />
    </div>
  );
}
