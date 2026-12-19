import { KeyboardShortcutsSettings } from "./keyboard-shortcuts-settings";

/**
 * Atalhos num lugar só: primeiro os do navegador — que são os que a pessoa
 * vem aqui trocar, porque colidem com o Chrome — e depois os de dentro do
 * app, que são fixos e só precisam ser lembrados.
 */
export function SettingsShortcutsTab() {
  return (
    <div className="space-y-6">
      <KeyboardShortcutsSettings />
    </div>
  );
}
