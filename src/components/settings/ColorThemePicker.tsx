"use client";

import { useId, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Palette } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useT, type TranslationKey } from "@/lib/i18n";
import { useColorTheme } from "@/lib/color-theme-store";
import {
  COLOR_THEMES,
  COLOR_THEME_GROUPS_ALL,
  getColorTheme,
  type ColorThemeMeta,
} from "@/lib/color-themes";

/** Quantas cabem na prévia — uma linha cheia da grade recolhida. */
const PREVIEW_COUNT = 6;

interface SwatchProps {
  theme: ColorThemeMeta;
  mode: "light" | "dark";
  isActive: boolean;
  onSelect: (id: string) => void;
}

function ColorThemeSwatch({ theme, mode, isActive, onSelect }: SwatchProps) {
  const [primary, accent, background] = theme.swatches[mode];

  return (
    <button
      type="button"
      onClick={() => onSelect(theme.id)}
      aria-pressed={isActive}
      aria-label={theme.label}
      className="group flex flex-col gap-1.5 text-left focus-visible:outline-hidden"
    >
      {/* A paleta em três faixas: superfície, primary, accent. A superfície
          domina porque é o que o usuário mais vê na tela. */}
      <span
        className={cn(
          "flex h-7 w-full overflow-hidden rounded-md border transition-all",
          "group-focus-visible:ring-2 group-focus-visible:ring-ring",
          isActive
            ? "border-primary ring-2 ring-primary ring-offset-2 ring-offset-background"
            : "border-border group-hover:border-primary/50"
        )}
      >
        <span className="w-1/2" style={{ backgroundColor: background }} />
        <span className="w-1/4" style={{ backgroundColor: primary }} />
        <span className="w-1/4" style={{ backgroundColor: accent }} />
      </span>
      <span
        className={cn(
          "truncate text-[11px] leading-none transition-colors",
          isActive
            ? "font-medium text-foreground"
            : "text-muted-foreground group-hover:text-foreground"
        )}
      >
        {theme.label}
      </span>
    </button>
  );
}

export function ColorThemePicker() {
  const { t } = useT();
  const { colorTheme, setColorTheme } = useColorTheme();
  const { resolvedTheme } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();

  // Cada paleta é prevista no modo em que o usuário está.
  const mode: "light" | "dark" = resolvedTheme === "light" ? "light" : "dark";

  /**
   * A prévia abre pela paleta em uso: uma fileira fixa esconderia a escolha de
   * quem estiver com algo de outro grupo, e o card recolhido não mostraria
   * nenhum swatch selecionado.
   */
  const preview = useMemo(() => {
    const active = getColorTheme(colorTheme);
    const rest = COLOR_THEMES.filter((theme) => theme.id !== active.id);
    return [active, ...rest].slice(0, PREVIEW_COUNT);
  }, [colorTheme]);

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="mb-4 flex items-center gap-3">
          <Palette className="h-5 w-5 text-primary" />
          <div>
            <h2 className="text-lg font-semibold">{t("settings.colorTheme")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("settings.colorThemeHint")}
            </p>
          </div>
        </div>

        <p className="mb-3 text-xs text-muted-foreground">
          {t("settings.colorThemeCurrent", {
            name: getColorTheme(colorTheme).label,
          })}
        </p>

        {/* Recolhido, uma fileira só. A grade fica em seis colunas fixas aqui
            (e não responsiva como a lista inteira) para a prévia ser sempre
            uma linha, em qualquer largura da janela. */}
        {!expanded && (
          <div className="grid grid-cols-6 gap-x-3">
            {preview.map((theme) => (
              <ColorThemeSwatch
                key={theme.id}
                theme={theme}
                mode={mode}
                isActive={theme.id === colorTheme}
                onSelect={setColorTheme}
              />
            ))}
          </div>
        )}

        {/* Sem scroll próprio: a lista inteira flui no scroll do modal, junto
            com os outros cards. Scroll aninhado prendia a roda do mouse aqui. */}
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              id={panelId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="space-y-4">
                {COLOR_THEME_GROUPS_ALL.map((group) => (
                  <div key={group.id}>
                    <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                      {t(
                        `settings.colorTheme.group.${group.id}` as TranslationKey
                      )}
                    </h3>
                    <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 sm:grid-cols-4 md:grid-cols-6">
                      {group.themes.map((theme) => (
                        <ColorThemeSwatch
                          key={theme.id}
                          theme={theme}
                          mode={mode}
                          isActive={theme.id === colorTheme}
                          onSelect={setColorTheme}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-3 flex justify-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls={panelId}
            className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            {expanded
              ? t("settings.colorTheme.showLess")
              : t("settings.colorTheme.showMore")}
            <ChevronDown
              aria-hidden
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-200",
                expanded && "rotate-180"
              )}
            />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
