import { useEffect, useState } from "react";
import { PanelsTopLeft } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/lib/toast";
import { useT } from "@/lib/i18n";
import { isExtension } from "@/lib/extension";
import {
  DOCK_ORIGINS,
  DOCK_POSITIONS,
  DOCK_STORAGE_KEY,
  defaultDockSettings,
  type DockPosition,
  type DockSettings,
} from "@/lib/dock-settings";

/**
 * Liga o dock flutuante e escolhe onde ele fica.
 *
 * O acesso às páginas é pedido aqui, no clique — é o único momento em que o
 * Chrome aceita `permissions.request`. Sem ele o service worker não registra
 * o content script, então a opção não teria efeito nenhum.
 */
export function DockSettingsCard() {
  const { t } = useT();
  const [settings, setSettings] = useState<DockSettings>(defaultDockSettings);

  useEffect(() => {
    if (!isExtension) return;

    const ler = () => {
      void chrome.storage.local.get(DOCK_STORAGE_KEY).then((stored) => {
        setSettings({
          ...defaultDockSettings(),
          ...(stored[DOCK_STORAGE_KEY] ?? {}),
        });
      });
    };

    ler();

    const onChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area === "local" && DOCK_STORAGE_KEY in changes) ler();
    };

    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  const salvar = (patch: Partial<DockSettings>) => {
    const proximo = { ...settings, ...patch };
    setSettings(proximo);
    void chrome.storage.local.set({ [DOCK_STORAGE_KEY]: proximo });
  };

  const alternar = async (enabled: boolean) => {
    if (!enabled) {
      salvar({ enabled: false });
      return;
    }

    let concedido = false;

    try {
      concedido = await chrome.permissions.request({ origins: DOCK_ORIGINS });
    } catch (error) {
      // acontece quando o manifest não declara a origem em
      // optional_host_permissions: o Chrome rejeita sem abrir diálogo
      toast.error(t("dock.permissionError"), {
        description: (error as Error).message,
        duration: 8000,
      });
      return;
    }

    if (!concedido) {
      toast.error(t("dock.permissionDenied"), {
        description: t("dock.permissionDeniedHint"),
      });
      return;
    }

    salvar({ enabled: true, collapsed: false });
    toast.success(t("dock.enabled"), { description: t("dock.enabledHint") });
  };

  if (!isExtension) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PanelsTopLeft className="h-4 w-4" />
          {t("dock.title")}
        </CardTitle>
        <CardDescription>{t("dock.hint")}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="dock-enabled" className="text-sm font-medium">
            {t("dock.enable")}
          </Label>
          <Switch
            id="dock-enabled"
            checked={settings.enabled}
            onCheckedChange={(valor) => void alternar(valor)}
          />
        </div>

        {settings.enabled && (
          <div className="space-y-2">
            <Label htmlFor="dock-position" className="text-sm font-medium">
              {t("dock.position")}
            </Label>
            <p className="text-xs text-muted-foreground">
              {t("dock.positionHint")}
            </p>
            <Select
              value={settings.position}
              onValueChange={(valor) =>
                salvar({ position: valor as DockPosition })
              }
            >
              <SelectTrigger id="dock-position" className="w-[240px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DOCK_POSITIONS.map((posicao) => (
                  <SelectItem key={posicao} value={posicao}>
                    {t(`dock.pos.${posicao}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          {t("dock.permissionHint")}
        </p>
      </CardContent>
    </Card>
  );
}
