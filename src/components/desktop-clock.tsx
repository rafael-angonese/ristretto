"use client";

import { useEffect, useState } from "react";
import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  clockAnchor,
  clockFontSize,
  useClockSettings,
  usesTwelveHour,
} from "@/lib/clock-settings";

/**
 * O relógio grande da área de trabalho, como na lofi-tab
 * (`src/components/Clock.js`) e na ghiblify (widget `#time`): só hora e
 * minuto, sem moldura, atrás das janelas.
 *
 * Onde ele cai, se cai e em quantas horas conta vem de `clock-settings`: o
 * meio da tela e o formato do idioma são só os padrões, e a ghiblify já
 * mostrava que esses são os primeiros ajustes que as pessoas procuram.
 *
 * Fica dentro do `Desktop` e não no `App` de propósito: é fundo, igual à
 * malha de pontos, e precisa do quadro que já desconta a barra de menu e a
 * dock para encostar na área útil, não na viewport.
 */

interface ClockParts {
  /** Já convertida para 12 horas quando o formato em vigor pede. */
  hour: number;
  minute: number;
  /** AM/PM: só existe no formato de 12 horas. */
  dayPeriod: string | null;
}

function readClock(twelveHour: boolean): ClockParts {
  const now = new Date();
  const hour = now.getHours();

  return {
    hour: twelveHour ? hour % 12 || 12 : hour,
    minute: now.getMinutes(),
    dayPeriod: twelveHour ? (hour >= 12 ? "PM" : "AM") : null,
  };
}

export function DesktopClock() {
  const { locale } = useT();
  const { settings } = useClockSettings();
  const twelveHour = usesTwelveHour(settings.format, locale);
  const [parts, setParts] = useState<ClockParts>(() => readClock(twelveHour));

  // Acerta no segundo zero em vez de contar de minuto em minuto: um intervalo
  // fixo acumula atraso e a troca do dígito sai fora da hora cheia.
  useEffect(() => {
    let timeout: number;

    const tick = () => {
      setParts(readClock(twelveHour));

      const now = new Date();
      const nextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();

      timeout = window.setTimeout(tick, nextMinute);
    };

    tick();

    return () => window.clearTimeout(timeout);
  }, [twelveHour]);

  // Depois dos hooks: desligar o relógio não pode mudar a ordem deles.
  if (!settings.visible) return null;

  const anchor = clockAnchor(settings.position);

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 flex select-none p-4",
        anchor.align,
        anchor.justify
      )}
    >
      <NumberFlowGroup>
        <div
          style={
            {
              fontVariantNumeric: "tabular-nums",
              "--number-flow-char-height": "0.85em",
              fontSize: clockFontSize(settings.position),
            } as React.CSSProperties
          }
          className="flex items-baseline font-semibold leading-none text-white/90 [text-shadow:0_2px_12px_rgb(0_0_0/0.45)]"
        >
          <NumberFlow
            value={parts.hour}
            format={{ minimumIntegerDigits: twelveHour ? 1 : 2 }}
          />
          <NumberFlow
            prefix=":"
            value={parts.minute}
            digits={{ 1: { max: 5 } }}
            format={{ minimumIntegerDigits: 2 }}
          />

          {/* Centralizado, o AM/PM tem largura zero de propósito: fica no
              fluxo (e portanto na mesma linha de base dos dígitos) sem entrar
              na conta do centro, que é dos dígitos — senão a hora nasce torta
              para a esquerda. Encostado numa borda não há centro a proteger, e
              largura zero só jogaria o AM/PM para fora da tela. */}
          {parts.dayPeriod && (
            <span
              className={cn(
                "ml-[0.08em] overflow-visible whitespace-nowrap text-[0.25em] font-medium tracking-wide",
                anchor.horizontallyCentered && "w-0 basis-0"
              )}
            >
              {parts.dayPeriod}
            </span>
          )}
        </div>
      </NumberFlowGroup>
    </div>
  );
}
