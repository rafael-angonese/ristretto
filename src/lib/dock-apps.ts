import type { AppId } from "@/lib/constants";

/**
 * Quais apps aparecem nas docks, e em que ordem.
 *
 * A mesma escolha vale para as duas: a da nova aba e a flutuante.
 *
 * Só o formato mora aqui — tipos e funções puras. O estado em si fica em
 * `dock-apps-store`, porque este arquivo é importado pelo `overlay-dock`, que
 * roda na página dos outros: ler storage e pendurar listener lá seria deixar
 * rastro em todo site visitado.
 */
export const DOCK_APPS_STORAGE_KEY = "dockApps";

/** Ordem de fábrica — a mesma de `APP_ITEMS`, com Ajustes no fim. */
export const DEFAULT_DOCK_APPS: AppId[] = [
  "todo",
  "kanban",
  "habit",
  "pomodoro",
  "notepad",
  "draw",
  "youtube",
  "settings",
];

export interface DockAppsSettings {
  /** Ordem escolhida pelo usuário. Apps que ela não cita entram no fim. */
  order: AppId[];
  /** Apps que o usuário tirou da dock. */
  hidden: AppId[];
}

export const defaultDockAppsSettings = (): DockAppsSettings => ({
  order: [...DEFAULT_DOCK_APPS],
  hidden: [],
});

const onlyKnownApps = (value: unknown): AppId[] => {
  if (!Array.isArray(value)) return [];

  const apps: AppId[] = [];

  for (const item of value) {
    const id = item as AppId;
    if (!DEFAULT_DOCK_APPS.includes(id) || apps.includes(id)) continue;
    apps.push(id);
  }

  return apps;
};

/**
 * Aceita qualquer coisa vinda do storage e devolve um valor íntegro.
 *
 * Guardar ordem e ocultos em campos separados é o que faz um app novo de uma
 * versão futura aparecer sozinho: ele não está na ordem salva (entra no fim)
 * nem na lista de ocultos (continua visível).
 */
export function normalizeDockAppsSettings(value: unknown): DockAppsSettings {
  const stored = (value ?? {}) as Partial<DockAppsSettings>;
  const order = onlyKnownApps(stored.order);

  return {
    order: [...order, ...DEFAULT_DOCK_APPS.filter((id) => !order.includes(id))],
    hidden: onlyKnownApps(stored.hidden),
  };
}

/** Todos os apps configuráveis, na ordem do usuário — para a tela de ajustes. */
export function orderedDockApps(settings: DockAppsSettings): AppId[] {
  return settings.order;
}

/**
 * Só os que vão para a dock, na ordem do usuário. Pode vir vazio: quem
 * esconde tudo não quer dock nenhuma, e as docks somem.
 */
export function visibleDockApps(settings: DockAppsSettings): AppId[] {
  return settings.order.filter((id) => !settings.hidden.includes(id));
}
