import { APP_ITEMS, SETTINGS_APP } from "./constants";
import type { TranslationKey } from "./i18n";
import { getModifierKey, isMac } from "./utils";

/**
 * Catálogo de atalhos — é daqui que a aba Atalhos se desenha.
 *
 * Os do navegador moram no `manifest.json` e quem manda neles é o Chrome:
 * aqui só fica a descrição do que cada comando faz. A tecla em si vem de
 * `chrome.commands.getAll()`, porque a pessoa pode ter trocado na página de
 * atalhos — e aí o manifest não é mais a verdade.
 *
 * Os de dentro do app são os que a UI realmente escuta. Se um atalho sumir do
 * código, tem que sumir daqui junto: uma lista que mente é pior que lista
 * nenhuma.
 */

/** Página nativa onde o Chrome deixa remapear os comandos da extensão. */
export const CHROME_SHORTCUTS_URL = "chrome://extensions/shortcuts";

export type BrowserCommand = {
  /** nome do comando no manifest */
  id: string;
  labelKey: TranslationKey;
  hintKey: TranslationKey;
};

/**
 * O Chrome ignora a nossa descrição do `_execute_action` e mostra "Ativar a
 * extensão" na página dele. O rótulo decente fica por nossa conta.
 */
export const BROWSER_COMMANDS: readonly BrowserCommand[] = [
  {
    id: "_execute_action",
    labelKey: "shortcuts.cmd.panel",
    hintKey: "shortcuts.cmd.panelHint",
  },
  {
    id: "float-player",
    labelKey: "shortcuts.cmd.player",
    hintKey: "shortcuts.cmd.playerHint",
  },
  {
    id: "toggle-draw",
    labelKey: "shortcuts.cmd.draw",
    hintKey: "shortcuts.cmd.drawHint",
  },
];

export type ShortcutRow = {
  labelKey: TranslationKey;
  /** cada item vira uma tecla na tela, combinadas entre si */
  keys: string[];
  /** segunda combinação equivalente, exibida depois de um "ou" */
  alt?: string[];
};

export type ShortcutGroup = {
  titleKey: TranslationKey;
  rows: ShortcutRow[];
};

/**
 * Função e não constante: o símbolo do modificador depende do sistema, e o
 * módulo é avaliado antes de qualquer render.
 */
export function workspaceShortcutGroups(): ShortcutGroup[] {
  const mod = getModifierKey(); // ⌘ no mac, Ctrl no resto

  return [
    {
      titleKey: "shortcuts.group.workspace",
      rows: [
        { labelKey: "shortcuts.palette", keys: [mod, "K"] },
        { labelKey: "shortcuts.closeWindow", keys: [mod, "W"] },
        // Fechar tudo e restaurar exigem a tecla ⌘ no handler; fora do mac
        // não há combinação equivalente, então nem aparecem.
        ...(isMac()
          ? [
              {
                labelKey: "shortcuts.closeAll" as TranslationKey,
                keys: ["⌘", "⇧", "W"],
              },
              {
                labelKey: "shortcuts.resetAll" as TranslationKey,
                keys: ["⌘", "⇧", "R"],
              },
            ]
          : []),
      ],
    },
    {
      titleKey: "shortcuts.group.apps",
      rows: [
        ...APP_ITEMS.map((app) => ({
          labelKey: app.labelKey,
          keys: [mod, app.shortcutKey],
        })),
        {
          labelKey: SETTINGS_APP.labelKey,
          keys: [mod, SETTINGS_APP.shortcutKey],
        },
      ],
    },
    {
      titleKey: "shortcuts.group.notepad",
      rows: [
        { labelKey: "shortcuts.notepad.search", keys: [mod, "L"] },
        { labelKey: "shortcuts.notepad.new", keys: [mod, "B"] },
        { labelKey: "shortcuts.notepad.save", keys: [mod, "S"] },
      ],
    },
    {
      titleKey: "shortcuts.group.pomodoro",
      rows: [
        { labelKey: "shortcuts.pomodoro.startPause", keys: ["Space"] },
        { labelKey: "shortcuts.pomodoro.reset", keys: [mod, "R"] },
        { labelKey: "shortcuts.pomodoro.stop", keys: [mod, "S"] },
      ],
    },
    {
      // letra e número, como é de praxe numa lousa (ver SHORTCUTS no engine)
      titleKey: "shortcuts.group.draw",
      rows: [
        { labelKey: "draw.tool.selection", keys: ["V"], alt: ["1"] },
        { labelKey: "draw.tool.rectangle", keys: ["R"], alt: ["2"] },
        { labelKey: "draw.tool.diamond", keys: ["D"], alt: ["3"] },
        { labelKey: "draw.tool.ellipse", keys: ["O"], alt: ["4"] },
        { labelKey: "draw.tool.arrow", keys: ["A"], alt: ["5"] },
        { labelKey: "draw.tool.line", keys: ["L"], alt: ["6"] },
        { labelKey: "draw.tool.freedraw", keys: ["P"], alt: ["7"] },
        { labelKey: "draw.tool.text", keys: ["T"], alt: ["8"] },
        { labelKey: "draw.tool.eraser", keys: ["E"], alt: ["9"] },
        { labelKey: "shortcuts.draw.undo", keys: [mod, "Z"] },
        {
          labelKey: "shortcuts.draw.redo",
          keys: [mod, "⇧", "Z"],
          alt: [mod, "Y"],
        },
        { labelKey: "shortcuts.draw.selectAll", keys: [mod, "A"] },
        { labelKey: "shortcuts.draw.duplicate", keys: [mod, "D"] },
        { labelKey: "shortcuts.draw.delete", keys: ["Delete"] },
        { labelKey: "shortcuts.draw.nudge", keys: ["←", "↑", "↓", "→"] },
        { labelKey: "shortcuts.draw.pan", keys: ["Space"] },
        { labelKey: "shortcuts.draw.exit", keys: ["Esc"] },
      ],
    },
  ];
}
