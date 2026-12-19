/**
 * CSS da interface do Draw, como string.
 *
 * Vai para dentro de um shadow root — tanto na página dos outros quanto na
 * janela da lousa. É isso que garante que a barra tenha exatamente a mesma
 * cara nos dois lugares, sem depender do Tailwind (que não existe dentro de
 * um content script) nem sofrer com o CSS da página hospedeira.
 *
 * A paleta: roxo #6965db no destaque, ilhas brancas com sombra baixa, e um
 * modo escuro que acompanha o sistema.
 */
export const DRAW_CSS = `
:host {
  all: initial;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  font-family: var(--draw-font);
}

.draw-root {
  --draw-font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --draw-bg: #ffffff;
  --draw-bg-muted: #f1f0ff;
  --draw-border: #e9ecef;
  --draw-text: #1b1b1f;
  --draw-text-muted: #70707c;
  --draw-accent: #6965db;
  --draw-accent-soft: #e0dfff;
  --draw-shadow: 0 4px 16px rgba(0, 0, 0, 0.14);
  --draw-danger: #e03131;

  position: absolute;
  inset: 0;
  color: var(--draw-text);
  pointer-events: none;
}

/*
 * Três estados de tema: sem atributo segue o sistema; com data-theme a
 * escolha do app manda. A janela da lousa usa o atributo, o overlay deixa
 * o sistema decidir.
 */
@media (prefers-color-scheme: dark) {
  .draw-root:not([data-theme="light"]) {
    --draw-bg: #232329;
    --draw-bg-muted: #31303b;
    --draw-border: #35353d;
    --draw-text: #e3e3e8;
    --draw-text-muted: #9a9aa6;
    --draw-accent: #a8a5ff;
    --draw-accent-soft: #403e6a;
    --draw-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);
  }
}

.draw-root[data-theme="dark"] {
  --draw-bg: #232329;
  --draw-bg-muted: #31303b;
  --draw-border: #35353d;
  --draw-text: #e3e3e8;
  --draw-text-muted: #9a9aa6;
  --draw-accent: #a8a5ff;
  --draw-accent-soft: #403e6a;
  --draw-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);
}

.draw-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: auto;
  touch-action: none;
}

.draw-root[data-mode="page"] .draw-canvas {
  /* na página alheia o quadriculado não cabe: o fundo é o site */
  background: transparent;
}

.draw-root[data-mode="board"] .draw-canvas {
  background: #ffffff;
}

/*
 * Lousa no escuro: em vez de trocar as cores do desenho, inverte-se o canvas
 * inteiro. Um traço preto num fundo preto some;
 * invertendo, o mesmo arquivo fica legível nos dois temas e o PNG exportado
 * continua saindo com as cores que a pessoa escolheu.
 *
 * Só vale para a lousa: por cima de uma página de verdade, inverter o desenho
 * brigaria com as cores do site.
 */
@media (prefers-color-scheme: dark) {
  .draw-root[data-mode="board"]:not([data-theme="light"]) .draw-canvas,
  .draw-root[data-mode="board"]:not([data-theme="light"]) .draw-text-editor {
    filter: invert(93%) hue-rotate(180deg);
  }
}

.draw-root[data-mode="board"][data-theme="dark"] .draw-canvas,
.draw-root[data-mode="board"][data-theme="dark"] .draw-text-editor {
  filter: invert(93%) hue-rotate(180deg);
}

.draw-root[data-mode="board"][data-theme="light"] .draw-canvas,
.draw-root[data-mode="board"][data-theme="light"] .draw-text-editor {
  filter: none;
}

.draw-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.draw-text-editor {
  position: absolute;
  z-index: 2;
  min-width: 2ch;
  margin: 0;
  padding: 0;
  border: 0;
  outline: 0;
  resize: none;
  overflow: hidden;
  white-space: pre;
  background: transparent;
  pointer-events: auto;
  caret-color: currentColor;
  backface-visibility: hidden;
}

/* ------------------------------------------------------------------ ilhas */

.draw-island {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 5px;
  border: 1px solid var(--draw-border);
  border-radius: 12px;
  background: var(--draw-bg);
  box-shadow: var(--draw-shadow);
  pointer-events: auto;
}

.draw-toolbar {
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 24px);
  flex-wrap: wrap;
  justify-content: center;
}

.draw-panel {
  top: 68px;
  left: 12px;
  width: 212px;
  max-height: calc(100% - 150px);
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  padding: 12px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.draw-panel::-webkit-scrollbar {
  width: 8px;
}

.draw-panel::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 8px;
  background: var(--draw-border);
  background-clip: content-box;
}

.draw-footer {
  bottom: 12px;
  left: 12px;
}

.draw-corner {
  top: 12px;
  right: 12px;
}

.draw-hidden {
  display: none !important;
}

/* ---------------------------------------------------------------- botões */

.draw-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--draw-text);
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}

.draw-btn svg {
  width: 18px;
  height: 18px;
}

.draw-btn:hover:not(:disabled) {
  background: var(--draw-bg-muted);
}

.draw-btn[aria-pressed="true"] {
  background: var(--draw-accent-soft);
  color: var(--draw-accent);
}

.draw-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.draw-btn:focus-visible {
  outline: 2px solid var(--draw-accent);
  outline-offset: 1px;
}

.draw-btn[data-danger="true"]:hover {
  color: var(--draw-danger);
}

/* número do atalho */
.draw-btn .draw-key {
  position: absolute;
  right: 3px;
  bottom: 2px;
  font-size: 8px;
  line-height: 1;
  color: var(--draw-text-muted);
}

.draw-btn[aria-pressed="true"] .draw-key {
  color: var(--draw-accent);
}

.draw-divider {
  width: 1px;
  height: 22px;
  margin: 0 3px;
  background: var(--draw-border);
}

.draw-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--draw-text-muted);
  user-select: none;
}

.draw-section {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.draw-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.draw-opt {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: var(--draw-bg-muted);
  color: var(--draw-text);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}

.draw-opt svg {
  width: 20px;
  height: 20px;
}

.draw-opt:hover {
  background: var(--draw-border);
}

.draw-opt[aria-pressed="true"] {
  background: var(--draw-accent-soft);
  color: var(--draw-accent);
}

.draw-opt:focus-visible {
  outline: 2px solid var(--draw-accent);
  outline-offset: 1px;
}

/* --------------------------------------------------------------- cores */

.draw-swatches {
  display: flex;
  align-items: center;
  gap: 5px;
}

.draw-swatch {
  width: 23px;
  height: 23px;
  border: 1px solid var(--draw-border);
  border-radius: 7px;
  cursor: pointer;
  padding: 0;
  transition: transform 0.12s ease;
}

.draw-swatch:hover {
  transform: scale(1.08);
}

.draw-swatch[aria-pressed="true"] {
  outline: 2px solid var(--draw-accent);
  outline-offset: 1px;
}

/* xadrez discreto para dizer "sem preenchimento" */
.draw-swatch[data-transparent="true"] {
  background-color: #ffffff;
  background-image: linear-gradient(45deg, #d0d0d8 25%, transparent 25%),
    linear-gradient(-45deg, #d0d0d8 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #d0d0d8 75%),
    linear-gradient(-45deg, transparent 75%, #d0d0d8 75%);
  background-size: 8px 8px;
  background-position: 0 0, 0 4px, 4px -4px, -4px 0;
}

.draw-color-field {
  position: relative;
  width: 23px;
  height: 23px;
  margin-left: auto;
  border: 1px solid var(--draw-border);
  border-radius: 7px;
  overflow: hidden;
}

.draw-color-field input {
  position: absolute;
  inset: -6px;
  width: calc(100% + 12px);
  height: calc(100% + 12px);
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

/* ------------------------------------------------------------- opacidade */

.draw-slider {
  width: 100%;
  height: 18px;
  accent-color: var(--draw-accent);
  cursor: pointer;
}

.draw-zoom {
  min-width: 46px;
  padding: 0 4px;
  border: 0;
  background: transparent;
  color: var(--draw-text);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  text-align: center;
  cursor: pointer;
}

.draw-hint {
  position: absolute;
  /* acima da âncora padrão do dock flutuante, que também é embaixo no centro */
  bottom: 72px;
  left: 50%;
  transform: translateX(-50%);
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--draw-bg);
  border: 1px solid var(--draw-border);
  box-shadow: var(--draw-shadow);
  font-size: 11px;
  color: var(--draw-text-muted);
  pointer-events: none;
  white-space: nowrap;
}

@media (max-width: 720px) {
  .draw-panel {
    width: 180px;
    top: 60px;
  }

  .draw-hint {
    display: none;
  }
}
`;
