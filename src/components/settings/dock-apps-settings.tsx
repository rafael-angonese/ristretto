"use client";

import { useMemo } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, LayoutGrid } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn, formatShortcut } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import { useDockApps } from "@/hooks/use-dock-apps";
import { APP_ITEMS, SETTINGS_APP, type AppId } from "@/lib/constants";

/** Os ícones de `APP_ITEMS` vêm em 24px, grandes demais para uma lista. */
const ICONE = "[&>svg]:h-4 [&>svg]:w-4";

/** Ajustes é um app como os outros aqui: dá para esconder e reordenar. */
const APPS_DA_DOCK = [...APP_ITEMS, SETTINGS_APP];

function LinhaApp({
  appId,
  visivel,
  onToggle,
}: {
  appId: AppId;
  visivel: boolean;
  onToggle: (visivel: boolean) => void;
}) {
  const { t } = useT();
  const item = APPS_DA_DOCK.find((app) => app.id === appId);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: appId });

  if (!item) return null;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-3 rounded-md border bg-background/40 px-2 py-2",
        isDragging && "relative z-10 shadow-md"
      )}
    >
      <button
        type="button"
        className="cursor-grab touch-none rounded p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        aria-label={t("dockApps.drag")}
        title={t("dockApps.drag")}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <span
        className={cn(
          ICONE,
          "text-muted-foreground",
          visivel && "text-foreground"
        )}
      >
        {item.icon}
      </span>

      <span
        className={cn(
          "flex-1 text-sm font-medium",
          !visivel && "text-muted-foreground"
        )}
      >
        {t(item.labelKey)}
      </span>

      <Switch
        checked={visivel}
        onCheckedChange={onToggle}
        aria-label={t(item.labelKey)}
      />
    </div>
  );
}

/**
 * Escolhe quais apps aparecem nas docks — e em que ordem.
 *
 * A lista vale para as duas: a da nova aba e a flutuante. Esconder um app não
 * o desliga; ele continua à mão pela barra de menu, pelo ⌘K e pelo ícone da
 * extensão. Vale para Ajustes também — esconder tudo faz as docks sumirem.
 */
export function DockAppsSettings() {
  const { t } = useT();
  const { settings, ordered, visible, toggle, reorder, reset, isDefault } =
    useDockApps();

  const sensors = useSensors(
    // uma distância mínima para um clique trêmulo na alça não virar arrasto
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const escondidos = useMemo(
    () => new Set(settings.hidden),
    [settings.hidden]
  );

  const aoSoltar = (evento: DragEndEvent) => {
    const { active, over } = evento;
    if (!over || active.id === over.id) return;

    const de = ordered.indexOf(active.id as AppId);
    const para = ordered.indexOf(over.id as AppId);
    if (de < 0 || para < 0) return;

    reorder(arrayMove(ordered, de, para));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LayoutGrid className="h-4 w-4" />
          {t("dockApps.title")}
        </CardTitle>
        <CardDescription>{t("dockApps.hint")}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={aoSoltar}
        >
          <SortableContext items={ordered} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {ordered.map((appId) => (
                <LinhaApp
                  key={appId}
                  appId={appId}
                  visivel={!escondidos.has(appId)}
                  onToggle={(mostrar) => toggle(appId, mostrar)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        {visible.length === 0 && (
          <Alert className="border bg-yellow-500/20">
            <AlertDescription>
              {t("dockApps.empty", { shortcut: formatShortcut("K") })}
            </AlertDescription>
          </Alert>
        )}

        {!isDefault && (
          <Button variant="outline" size="sm" onClick={reset}>
            {t("dockApps.reset")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
