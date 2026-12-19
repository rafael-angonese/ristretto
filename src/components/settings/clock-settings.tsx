"use client";

import { useId, useState } from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useT, type TranslationKey } from "@/lib/i18n";
import {
  CLOCK_FORMATS,
  CLOCK_POSITIONS,
  clockAnchor,
  useClockSettings,
  type ClockFormat,
  type ClockPosition,
} from "@/lib/clock-settings";

const positionKey = (position: ClockPosition) =>
  `settings.clock.pos.${position}` as TranslationKey;

const formatKey = (format: ClockFormat) =>
  `settings.clock.format.${format}` as TranslationKey;

/**
 * Liga o relógio da área de trabalho, escolhe o canto dele e em quantas horas
 * ele conta.
 *
 * Card recolhido por padrão, igual aos ajustes do fundo: são três controles
 * que a maioria mexe uma vez e nunca mais, e abertos empurravam tema, paleta
 * e fonte para fora da vista.
 *
 * A posição é uma grade 3x3 em vez do `Select` que o dock usa: aqui a escolha
 * é um lugar na tela, e um mapa com a marquinha já no lugar diz isso sem
 * precisar ler nove rótulos. Os rótulos continuam no `aria-label`, para quem
 * navega por leitor de tela.
 */
export function ClockSettingsCard() {
  const { t } = useT();
  const { settings, setVisible, setPosition, setFormat } = useClockSettings();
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
          className="flex w-full items-center gap-3 rounded-md text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Clock className="h-5 w-5 shrink-0 text-primary" />
          <span className="flex-1 text-lg font-semibold">
            {t("settings.clock")}
          </span>

          {/* Fechado, nada denunciaria um relógio já desligado. */}
          {!open && !settings.visible && (
            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-primary">
              {t("settings.clock.hidden")}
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
                {t("settings.clockHint")}
              </p>

              <div className="mt-4 flex items-center justify-between gap-4">
                <Label htmlFor="clock-visible" className="text-sm font-medium">
                  {t("settings.clock.show")}
                </Label>
                <Switch
                  id="clock-visible"
                  checked={settings.visible}
                  onCheckedChange={setVisible}
                />
              </div>

              {/* Oculto, formato e posição não decidem nada — e um mapa de
                  posições de um relógio que não aparece só confunde. */}
              {settings.visible && (
                <>
                  <div className="mt-4 space-y-2">
                    <Label
                      htmlFor="clock-format"
                      className="text-sm font-medium"
                    >
                      {t("settings.clock.format")}
                    </Label>
                    <Select
                      value={settings.format}
                      onValueChange={(value) => setFormat(value as ClockFormat)}
                    >
                      <SelectTrigger
                        id="clock-format"
                        className="w-[240px] bg-background/50"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-background/90 backdrop-blur-md">
                        {CLOCK_FORMATS.map((format) => (
                          <SelectItem key={format} value={format}>
                            {t(formatKey(format))}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="mt-4 space-y-2">
                    <Label className="text-sm font-medium">
                      {t("settings.clock.position")}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t("settings.clock.positionHint")}
                    </p>

                    {/*
                      Primitivo do Radix e não o `RadioGroupItem` da ui: aquele
                      desenha a própria bolinha e ignora os filhos, então o
                      tile teria que ser um `<label>` por fora, com o controle
                      escondido dentro. Aqui o tile é o controle: o alvo do
                      clique é o que se vê, e as setas do teclado andam pela
                      grade.
                    */}
                    <RadioGroupPrimitive.Root
                      value={settings.position}
                      onValueChange={(value) =>
                        setPosition(value as ClockPosition)
                      }
                      aria-label={t("settings.clock.position")}
                      className="grid w-[228px] grid-cols-3 gap-2 pt-1"
                    >
                      {CLOCK_POSITIONS.map((position) => {
                        const anchor = clockAnchor(position);
                        const selected = settings.position === position;

                        return (
                          <RadioGroupPrimitive.Item
                            key={position}
                            value={position}
                            aria-label={t(positionKey(position))}
                            title={t(positionKey(position))}
                            className={cn(
                              "flex h-12 rounded-md border p-1.5 transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                              anchor.align,
                              anchor.justify,
                              selected
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-muted-foreground hover:bg-muted"
                            )}
                          >
                            {/* a marquinha é o relógio: mesma âncora do tile */}
                            <span
                              aria-hidden
                              className="h-1 w-5 rounded-full bg-current"
                            />
                          </RadioGroupPrimitive.Item>
                        );
                      })}
                    </RadioGroupPrimitive.Root>

                    <p className="pt-1 text-xs text-muted-foreground">
                      {t(positionKey(settings.position))}
                    </p>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
