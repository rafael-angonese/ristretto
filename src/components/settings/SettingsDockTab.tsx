import { DockAppsSettings } from "./dock-apps-settings";
import { DockSettingsCard } from "./dock-settings";

/**
 * As docks num lugar só: primeiro os ajustes da flutuante — que é o que a
 * pessoa vem ligar aqui — e depois quais apps aparecem nelas, escolha que
 * vale para as duas.
 */
export function SettingsDockTab() {
  return (
    <div className="space-y-6">
      <DockSettingsCard />
      <DockAppsSettings />
    </div>
  );
}
