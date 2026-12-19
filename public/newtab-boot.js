/**
 * Roda antes do bundle da nova aba — a CSP da MV3 não permite script inline,
 * por isso um arquivo separado em `public/`.
 *
 * Dois motivos para ser aqui e não no React: o desvio precisa sair antes de
 * qualquer pintura, e uma aba que não mostra o Ristretto não deve pagar o
 * custo de montar o workspace.
 *
 * Espelha `src/lib/newtab-mode.ts`. O modo claro/escuro e a paleta ficam a
 * cargo do `theme-boot.js`, que roda antes deste.
 */
(function () {
  var NATIVE_NEW_TAB_URL = "chrome://new-tab-page/";
  var MODES = ["ristretto", "native", "blank", "url"];

  // aberturas intencionais (popup, atalho, instalação) sempre abrem o app
  if (new URLSearchParams(location.search).has("workspace")) return;

  var settings = null;

  try {
    settings = JSON.parse(localStorage.getItem("newtab_settings") || "null");
  } catch (error) {
    settings = null;
  }

  // modo desconhecido (preferência antiga, storage adulterado) cai no padrão,
  // igual ao leitor de `src/lib/newtab-mode.ts`
  var mode = (settings && settings.mode) || "ristretto";
  if (MODES.indexOf(mode) === -1) mode = "ristretto";
  if (mode === "ristretto") return;

  function goToNativeNewTab() {
    if (typeof chrome === "undefined" || !chrome.tabs) return;

    chrome.tabs.getCurrent(function (tab) {
      if (!tab || chrome.runtime.lastError) return;

      chrome.tabs.update(tab.id, { url: NATIVE_NEW_TAB_URL }, function () {
        // navegador derivado que não tenha essa página: fica a aba em branco,
        // já pintada pelo theme-boot.js
      });
    });
  }

  if (mode === "url") {
    // `replace` em vez de `href`: a aba não deve virar uma entrada no
    // histórico atrás do site escolhido
    if (/^https?:\/\//i.test((settings && settings.url) || "")) {
      return location.replace(settings.url);
    }

    return;
  }

  if (mode === "blank") return;

  /**
   * O desvio para a NTP nativa é uma navegação normal, então esta página fica
   * atrás dela no histórico. Quando o usuário volta para cá, repetir o desvio
   * apagaria o que havia para a frente — seguir em frente reaproveita a
   * entrada que já existe.
   */
  var entry = performance.getEntriesByType("navigation")[0];

  if (entry && entry.type === "back_forward") {
    history.forward();
    // a entrada à frente pode não existir mais; não dá para ficar preso numa
    // página em branco
    setTimeout(goToNativeNewTab, 400);
    return;
  }

  // o bfcache devolve a página sem reexecutar o script
  addEventListener("pageshow", function (event) {
    if (event.persisted) history.forward();
  });

  goToNativeNewTab();
})();
