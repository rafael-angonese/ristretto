import { Suspense, lazy, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { ChevronDown, Pin, PinOff } from "lucide-react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { DEFAULT_WALLPAPER } from "@/lib/wallpapers";
import { usePinnedWindow } from "@/hooks/use-pinned-window";
import { rekeyOwnWindow, reportScreenSize } from "@/lib/extension";
import { translate, useT } from "@/lib/i18n";
import { LoadingFallback } from "@/components/ui/loading-fallback";
import { PortalContainerProvider } from "@/components/ui/portal-container";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { APP_ITEMS, SETTINGS_APP, type AppId } from "@/lib/constants";

/**
 * Página de uma janela solta: `app.html?app=kanban` renderiza só aquele app,
 * ocupando a janela inteira.
 *
 * É o caminho principal da extensão — o painel do ícone abre uma destas por
 * app. A nova aba (`newtab.html`) continua existindo para quem quiser o
 * workspace completo, com dock e janelas arrastáveis.
 */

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

const SWITCHABLE = [...APP_ITEMS, SETTINGS_APP];

const titleOf = (appId: AppId) =>
  translate(
    SWITCHABLE.find((item) => item.id === appId)?.labelKey ?? "app.settings"
  );

function getAppId(): AppId | null {
  const requested = new URLSearchParams(window.location.search).get("app");
  const known = SWITCHABLE.some((item) => item.id === requested);
  return known ? (requested as AppId) : null;
}

export function AppWindowPage() {
  /**
   * O app começa pelo `?app=` da URL, mas a janela troca de app sem
   * recarregar: navegar destruiria o documento e, com ele, a janela flutuante
   * quando estiver fixada. Serve nos dois modos — e, como o Chrome só permite
   * uma janela flutuante por vez, é o que substitui "fixar vários".
   */
  const [appId, setAppId] = useState(getAppId());
  const { t } = useT();
  const [wallpaper, setWallpaper] = useLocalStorage(
    "wallpaper",
    DEFAULT_WALLPAPER
  );
  const [font, setFont] = useLocalStorage("font", "font-satoshi");
  const { theme = "system", setTheme } = useTheme();
  const { pinned, pin, unpin, supportsPinning, portalContainer } =
    usePinnedWindow({
      width: 420,
      height: 560,
    });

  useEffect(() => {
    document.title = appId ? `${titleOf(appId)} · Ristretto` : "Ristretto";
    reportScreenSize();
  }, [appId]);

  const switchApp = (next: AppId) => {
    if (next === appId) return;

    const previous = appId;
    setAppId(next);

    // o service worker indexa as janelas por app; sem isso o painel abriria
    // outra janela para o app que já está aqui dentro
    if (previous) void rekeyOwnWindow(previous, next);
  };

  if (!appId) {
    return (
      <div className="flex h-screen items-center justify-center bg-background p-6 text-center text-sm text-muted-foreground">
        {t("window.noApp")}
      </div>
    );
  }

  const content = () => {
    switch (appId) {
      case "todo":
        return <TodoApp />;
      case "kanban":
        return <KanbanBoard />;
      case "pomodoro":
        return <PomodoroTimer />;
      case "notepad":
        return <Notepad />;
      case "youtube":
        return <YouTubePlayer />;
      case "habit":
        return <HabitTracker />;
      case "draw":
        return <DrawBoardApp />;
      case "settings":
        return (
          <Settings
            wallpaper={wallpaper}
            setWallpaper={setWallpaper}
            font={font}
            setFont={setFont}
            theme={theme}
            setTheme={setTheme}
            initialTab="general"
          />
        );
      default:
        return null;
    }
  };

  return (
    <PortalContainerProvider container={portalContainer}>
      <TooltipProvider>
        <div
          className={`${font} flex h-screen w-screen flex-col overflow-hidden bg-background antialiased`}
        >
          <header className="flex h-8 shrink-0 items-center gap-2 border-b border-border px-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  title={t("window.switchApp")}
                  className="flex min-w-0 flex-1 items-center gap-1 rounded px-1 py-0.5 -ml-1 text-left text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <span className="truncate">{t(`app.${appId}`)}</span>
                  <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44">
                {SWITCHABLE.map((item) => (
                  <DropdownMenuItem
                    key={item.id}
                    onSelect={() => switchApp(item.id)}
                    className="text-xs"
                    disabled={item.id === appId}
                  >
                    {t(item.labelKey)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {supportsPinning && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => {
                      if (pinned) unpin();
                      else void pin();
                    }}
                    aria-label={pinned ? t("window.unpin") : t("window.pin")}
                  >
                    {pinned ? (
                      <PinOff className="h-3.5 w-3.5" />
                    ) : (
                      <Pin className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {pinned
                    ? "Trazer de volta"
                    : "Fixar numa janela flutuante, sempre acima de tudo"}
                </TooltipContent>
              </Tooltip>
            )}
          </header>

          <div className="min-h-0 flex-1">
            <Suspense fallback={<LoadingFallback variant="app" />}>
              {content()}
            </Suspense>
          </div>
        </div>
      </TooltipProvider>
    </PortalContainerProvider>
  );
}
