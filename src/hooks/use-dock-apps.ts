import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { AppId } from "@/lib/constants";
import {
  defaultDockAppsSettings,
  orderedDockApps,
  visibleDockApps,
} from "@/lib/dock-apps";
import {
  getDockAppsSettings,
  saveDockAppsSettings,
  subscribeDockApps,
} from "@/lib/dock-apps-store";

/**
 * Lado React do `lib/dock-apps-store`. Mora aqui, e não lá, para o service
 * worker e os content scripts poderem usar o store sem puxar o React junto.
 */
export function useDockApps() {
  const settings = useSyncExternalStore(
    subscribeDockApps,
    getDockAppsSettings,
    getDockAppsSettings
  );

  const ordered = useMemo(() => orderedDockApps(settings), [settings]);
  const visible = useMemo(() => visibleDockApps(settings), [settings]);

  const toggle = useCallback(
    (appId: AppId, mostrar: boolean) => {
      saveDockAppsSettings({
        ...settings,
        hidden: mostrar
          ? settings.hidden.filter((id) => id !== appId)
          : [...settings.hidden, appId],
      });
    },
    [settings]
  );

  const reorder = useCallback(
    (order: AppId[]) => saveDockAppsSettings({ ...settings, order }),
    [settings]
  );

  const reset = useCallback(
    () => saveDockAppsSettings(defaultDockAppsSettings()),
    []
  );

  const isDefault =
    settings.hidden.length === 0 &&
    ordered.join() === defaultDockAppsSettings().order.join();

  return { settings, ordered, visible, toggle, reorder, reset, isDefault };
}
