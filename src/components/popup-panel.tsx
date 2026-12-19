import { cloneElement, isValidElement, useEffect, useState } from "react";
import { ExternalLink, PanelsTopLeft, PenTool, Timer } from "lucide-react";
import {
  RistrettoMark,
  RistrettoWordmark,
} from "@/components/brand/ristretto-logo";
import {
  APP_ITEMS,
  SETTINGS_APP,
  type AppId,
  type AppMenuItem,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { reportScreenSize } from "@/lib/extension";
import {
  DOCK_ORIGINS,
  DOCK_STORAGE_KEY,
  defaultDockSettings,
  type DockSettings,
} from "@/lib/dock-settings";
import { useT } from "@/lib/i18n";

/**
 * Painel que abre ao clicar no ícone da extensão — a porta de entrada do
 * Ristretto.
 *
 * Ele não roda nenhum app: clicar num item pede ao service worker para abrir
 * aquele app na própria janela (ou focar a que já estiver aberta). O popup
 * fecha em seguida, porque popups de extensão somem ao perder o foco.
 */

const PANEL_APPS = [...APP_ITEMS, SETTINGS_APP];

interface PomodoroState {
  phase: "work" | "break" | "longBreak";
  endsAt: number;
}

const PHASE_KEY = {
  work: "panel.focusRunning",
  break: "panel.breakRunning",
  longBreak: "panel.longBreakRunning",
} as const;

function formatRemaining(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds
    .toString()
    .padStart(2, "0")}`;
}

/** Os ícones de `constants` vêm em h-6 w-6; no painel eles são menores. */
function renderIcon(item: AppMenuItem) {
  if (!isValidElement<{ className?: string }>(item.icon)) return item.icon;
  return cloneElement(item.icon, { className: "h-[18px] w-[18px]" });
}

export function PopupPanel() {
  const { t } = useT();
  const [openApps, setOpenApps] = useState<AppId[]>([]);
  const [pomodoro, setPomodoro] = useState<PomodoroState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [dock, setDock] = useState<DockSettings>(defaultDockSettings);

  useEffect(() => {
    // o service worker usa isso para não abrir janela maior que a tela
    reportScreenSize();

    // quais apps já estão abertos em janela (o service worker guarda os ids)
    void chrome.storage.session
      .get("appWindows")
      .then((stored) => {
        const windows = (stored.appWindows ?? {}) as Record<string, number>;
        setOpenApps(Object.keys(windows) as AppId[]);
      })
      .catch(() => setOpenApps([]));

    void chrome.storage.local.get(DOCK_STORAGE_KEY).then((stored) => {
      setDock({ ...defaultDockSettings(), ...(stored[DOCK_STORAGE_KEY] ?? {}) });
    });

    void chrome.storage.session
      .get("pomodoro")
      .then((stored) => {
        const state = stored.pomodoro as PomodoroState | undefined;
        if (state?.endsAt && state.endsAt > Date.now()) setPomodoro(state);
      })
      .catch(() => setPomodoro(null));
  }, []);

  useEffect(() => {
    if (!pomodoro) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [pomodoro]);

  /**
   * O `window.close()` precisa esperar a resposta do service worker: fechar o
   * popup destrói o contexto e a mensagem se perde antes de ser entregue.
   */
  const send = async (message: Record<string, unknown>) => {
    try {
      await chrome.runtime.sendMessage(message);
    } catch (error) {
      console.error("[ristretto] falha ao abrir:", error);
    } finally {
      window.close();
    }
  };

  const openApp = (appId: AppId) => {
    void send({ type: "open-window", appId });
  };

  /**
   * Liga e desliga o dock flutuante daqui mesmo. Quando falta a permissão de
   * acesso aos sites, manda para os Ajustes em vez de pedir: o diálogo do
   * Chrome fecha o popup, e a resposta se perderia no caminho.
   */
  const toggleDock = async () => {
    if (dock.enabled) {
      await chrome.storage.local.set({
        [DOCK_STORAGE_KEY]: { ...dock, enabled: false },
      });
      setDock({ ...dock, enabled: false });
      return;
    }

    const temPermissao = await chrome.permissions.contains({
      origins: DOCK_ORIGINS,
    });

    if (!temPermissao) {
      void send({ type: "open-window", appId: "settings" });
      return;
    }

    await chrome.storage.local.set({
      [DOCK_STORAGE_KEY]: { ...dock, enabled: true, collapsed: false },
    });
    setDock({ ...dock, enabled: true, collapsed: false });
  };

  /** A nova aba continua existindo para quem quiser o workspace completo. */
  const openWorkspace = () => {
    void send({ type: "open-workspace" });
  };

  return (
    <div className="w-[352px] bg-background text-foreground">
      <header className="flex items-center gap-2.5 px-4 pt-3 pb-2">
        <RistrettoMark className="h-6 w-6" />
        <RistrettoWordmark
          className="h-[11px] w-auto text-foreground/70"
          title="Ristretto"
        />
        <div className="flex-1" />
        <button
          type="button"
          onClick={openWorkspace}
          title={t("panel.openWorkspaceTitle")}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {t("panel.openWorkspace")}
          <ExternalLink className="h-3 w-3" />
        </button>
      </header>

      {pomodoro && (
        <button
          type="button"
          onClick={() => openApp("pomodoro")}
          className="mx-4 mb-3 flex w-[calc(100%-2rem)] items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-left transition-colors hover:bg-muted/70"
        >
          <Timer className="h-4 w-4 text-primary" />
          <span className="text-xs text-muted-foreground">
            {t(PHASE_KEY[pomodoro.phase])}
          </span>
          <span className="ml-auto font-mono text-sm tabular-nums">
            {formatRemaining(pomodoro.endsAt - now)}
          </span>
        </button>
      )}

      <nav className="grid grid-cols-2 gap-1.5 px-3 pb-4">
        {PANEL_APPS.map((item) => {
          const isOpen = openApps.includes(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => openApp(item.id)}
              className={cn(
                "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                "hover:bg-accent focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
                isOpen && "bg-accent/40"
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground transition-colors",
                  "group-hover:text-foreground",
                  isOpen && "border-primary/30 text-foreground"
                )}
              >
                {renderIcon(item)}
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-medium">
                {t(item.labelKey)}
              </span>
              {isOpen && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                  title={t("panel.windowOpen")}
                />
              )}
            </button>
          );
        })}
      </nav>

      <footer className="border-t border-border px-3 py-2">
        <button
          type="button"
          onClick={() => void send({ type: "draw:toggle-active" })}
          title={t("panel.drawHereTitle")}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-accent"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground transition-colors">
            <PenTool className="h-[18px] w-[18px]" />
          </span>
          <span className="min-w-0 flex-1 truncate text-xs font-medium">
            {t("panel.drawHere")}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void toggleDock()}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-accent",
            dock.enabled && "text-foreground"
          )}
        >
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 transition-colors",
              dock.enabled
                ? "border-primary/40 text-primary"
                : "text-muted-foreground"
            )}
          >
            <PanelsTopLeft className="h-[18px] w-[18px]" />
          </span>
          <span className="min-w-0 flex-1 truncate text-xs font-medium">
            {t("dock.toggle")}
          </span>
          <span
            className={cn(
              "shrink-0 text-[10px]",
              dock.enabled ? "text-primary" : "text-muted-foreground"
            )}
          >
            {dock.enabled ? t("dock.toggleOn") : t("dock.toggleOff")}
          </span>
        </button>
      </footer>
    </div>
  );
}
