"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useT, type TranslationKey } from "@/lib/i18n";
import {
  ADJUSTMENT_KEYS,
  ADJUSTMENT_RANGES,
  useWallpaperAdjustments,
  type AdjustmentKey,
} from "@/lib/wallpaper-adjustments";

const labelKey = (key: AdjustmentKey) =>
  `settings.bgAdjust.${key}` as TranslationKey;

/**
 * Card recolhido por padrão: são quatro sliders que a maioria mexe uma vez e
 * nunca mais, e aberto empurravam tema, paleta e fonte para fora da vista.
 *
 * A explicação mora dentro do painel, não no cabeçalho — fechado, o card é só
 * o título e a seta.
 */
export function WallpaperAdjustments() {
  const { t } = useT();
  const { adjustments, setAdjustment, resetAdjustments, isDefault } =
    useWallpaperAdjustments();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <Card>
      <CardContent className="pt-6">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full items-center gap-3 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-md"
        >
          <SlidersHorizontal className="h-5 w-5 shrink-0 text-primary" />
          <span className="flex-1 text-lg font-semibold">
            {t("settings.bgAdjust")}
          </span>

          {/* Fechado, nada denunciaria um desfoque ou um brilho já aplicado. */}
          {!open && !isDefault && (
            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-primary">
              {t("settings.bgAdjust.modified")}
            </span>
          )}

          <ChevronDown
            aria-hidden
            className={cn(
              "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180"
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id={panelId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <p className="pt-3 text-sm text-muted-foreground">
                {t("settings.bgAdjustHint")}
              </p>

              <div className="mt-4 space-y-4">
                {ADJUSTMENT_KEYS.map((key) => {
                  const range = ADJUSTMENT_RANGES[key];
                  const value = adjustments[key];

                  return (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <Label htmlFor={`bg-${key}`} className="text-sm">
                          {t(labelKey(key))}
                        </Label>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {value}
                          {range.unit}
                        </span>
                      </div>
                      <Slider
                        id={`bg-${key}`}
                        min={range.min}
                        max={range.max}
                        step={range.step}
                        value={[value]}
                        onValueChange={([next]) => setAdjustment(key, next)}
                        aria-label={t(labelKey(key))}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetAdjustments}
                  // Nada a desfazer quando tudo já está no neutro.
                  disabled={isDefault}
                  className="gap-1.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t("settings.bgAdjust.reset")}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
