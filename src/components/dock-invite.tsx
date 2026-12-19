"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PanelsTopLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isExtension } from "@/lib/extension";
import { useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  DOCK_ORIGINS,
  DOCK_STORAGE_KEY,
  defaultDockSettings,
  type DockSettings,
} from "@/lib/dock-settings";

/** Recusar é para sempre: o convite não deve virar um lembrete chato. */
const DISMISSED_KEY = "dock_invite_dismissed";

/**
 * Convite único para ligar o dock flutuante.
 *
 * O dock é opt-in por um motivo que não dá para contornar: ele é um content
 * script, e o acesso às páginas mora em `optional_host_permissions` — o Chrome
 * só concede num gesto do usuário. Ligar por padrão deixaria o ajuste marcado
 * sem o dock nunca aparecer. Daí o convite: o clique aqui é o gesto que falta.
 */
export function DockInvite() {
  const { t } = useT();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isExtension) return;

    let cancelled = false;

    const decidir = async () => {
      try {
        if (localStorage.getItem(DISMISSED_KEY)) return;
      } catch {
        // storage bloqueado: melhor não insistir
        return;
      }

      const stored = await chrome.storage.local.get(DOCK_STORAGE_KEY);
      const settings: DockSettings = {
        ...defaultDockSettings(),
        ...(stored[DOCK_STORAGE_KEY] ?? {}),
      };

      if (cancelled || settings.enabled) return;

      setVisible(true);
    };

    void decidir();
    return () => {
      cancelled = true;
    };
  }, []);

  const dispensar = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // some nesta sessão e volta na próxima; nada a fazer
    }
  };

  const ligar = async () => {
    let concedido = false;

    try {
      // Precisa sair daqui, do clique: a ativação do usuário não sobrevive a
      // um hop pelo service worker.
      concedido = await chrome.permissions.request({ origins: DOCK_ORIGINS });
    } catch (error) {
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

    await chrome.storage.local.set({
      [DOCK_STORAGE_KEY]: { ...defaultDockSettings(), enabled: true },
    });

    dispensar();
    toast.success(t("dock.enabled"), { description: t("dock.enabledHint") });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          // A espera é só na entrada, para o convite não competir com a
          // primeira pintura. No `transition` do elemento ela valeria também
          // para a saída, e o card ficaria 1,2s na tela depois de dispensado.
          animate={{
            opacity: 1,
            y: 0,
            transition: { duration: 0.3, delay: 1.2 },
          }}
          exit={{ opacity: 0, y: 12, transition: { duration: 0.2 } }}
          className="fixed bottom-24 right-4 z-40 w-[300px] rounded-xl border border-border bg-background/80 p-4 shadow-lg backdrop-blur-md"
        >
          <button
            type="button"
            onClick={dispensar}
            aria-label={t("dock.invite.dismiss")}
            className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-2">
            <PanelsTopLeft className="h-4 w-4 shrink-0 text-primary" />
            <span className="text-sm font-semibold">{t("dock.title")}</span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {t("dock.invite.body")}
          </p>

          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground/80">
            {t("dock.permissionHint")}
          </p>

          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={dispensar} className="text-xs">
              {t("dock.invite.dismiss")}
            </Button>
            <Button size="sm" onClick={() => void ligar()} className="text-xs">
              {t("dock.invite.enable")}
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
