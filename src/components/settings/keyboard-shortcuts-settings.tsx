"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  isExtension,
  openShortcutsPage,
  readBrowserShortcuts,
} from "@/lib/extension";
import {
  BROWSER_COMMANDS,
  CHROME_SHORTCUTS_URL,
  workspaceShortcutGroups,
  type ShortcutRow,
} from "@/lib/shortcuts";
import { useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-border bg-muted/70 px-1.5 font-mono text-[11px] font-medium text-foreground shadow-xs">
      {children}
    </kbd>
  );
}

function Combo({ keys }: { keys: string[] }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {keys.map((key, index) => (
        <Key key={`${key}-${index}`}>{key}</Key>
      ))}
    </span>
  );
}

function Row({ row }: { row: ShortcutRow }) {
  const { t } = useT();

  return (
    <li className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-muted-foreground">{t(row.labelKey)}</span>
      <span className="inline-flex items-center gap-1.5">
        <Combo keys={row.keys} />
        {row.alt && (
          <>
            <span className="text-xs text-muted-foreground">
              {t("shortcuts.or")}
            </span>
            <Combo keys={row.alt} />
          </>
        )}
      </span>
    </li>
  );
}

/**
 * Atalhos do navegador: os do `manifest.json`, que valem em qualquer aba.
 *
 * As teclas vêm do Chrome e não do manifest — o que está lá é só sugestão, e
 * some assim que a pessoa remapeia. Como a troca acontece numa página que não
 * é nossa, relemos quando a aba volta ao foco: assim o que está na tela
 * acompanha o que foi mudado lá fora.
 */
function BrowserShortcutsCard() {
  const { t } = useT();

  const [shortcuts, setShortcuts] = useState<Record<string, string>>({});

  const refresh = useCallback(() => {
    void readBrowserShortcuts().then(setShortcuts);
  }, []);

  useEffect(() => {
    refresh();

    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refresh);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(CHROME_SHORTCUTS_URL);
      toast.success(t("shortcuts.copied"), {
        description: t("shortcuts.copiedHint"),
      });
    } catch {
      toast.error(CHROME_SHORTCUTS_URL);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("shortcuts.browser")}</CardTitle>
        <CardDescription>{t("shortcuts.browserHint")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-2">
          {BROWSER_COMMANDS.map((command) => {
            const shortcut = shortcuts[command.id];

            return (
              <li
                key={command.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-border/60 bg-muted/20 p-3"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{t(command.labelKey)}</p>
                  <p className="text-xs text-muted-foreground">
                    {t(command.hintKey)}
                  </p>
                </div>
                {shortcut ? (
                  <Combo keys={shortcut.split("+")} />
                ) : (
                  <Badge
                    variant="outline"
                    className="shrink-0 border-dashed text-muted-foreground"
                  >
                    {t("shortcuts.unset")}
                  </Badge>
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => void openShortcutsPage()}
          >
            <ExternalLink className="h-4 w-4" />
            {t("shortcuts.manage")}
          </Button>
          {/* o endereço aparece inteiro porque quem quiser pode colar na barra */}
          <Button
            variant="ghost"
            className="gap-2 font-mono text-xs text-muted-foreground"
            onClick={() => void copyAddress()}
            title={t("shortcuts.copyAddress")}
          >
            <Copy className="h-3.5 w-3.5" />
            {CHROME_SHORTCUTS_URL}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          {t("shortcuts.unsetHint")}
        </p>
      </CardContent>
    </Card>
  );
}

/** Atalhos que o próprio app escuta — fixos, sem página do Chrome no meio. */
function InAppShortcutsCard() {
  const { t } = useT();

  const groups = workspaceShortcutGroups();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("shortcuts.inApp")}</CardTitle>
        <CardDescription>{t("shortcuts.inAppHint")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {groups.map((group) => (
          <section key={group.titleKey} className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t(group.titleKey)}
            </h4>
            <ul className="divide-y divide-border/50">
              {group.rows.map((row) => (
                <Row key={`${group.titleKey}-${row.labelKey}`} row={row} />
              ))}
            </ul>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

export function KeyboardShortcutsSettings() {
  return (
    <>
      {/* fora da extensão (pnpm dev no navegador) não existem comandos */}
      {isExtension && <BrowserShortcutsCard />}
      <InAppShortcutsCard />
    </>
  );
}
