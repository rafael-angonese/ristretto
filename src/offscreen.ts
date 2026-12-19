/**
 * Offscreen document: existe só para tocar som quando não há nenhuma aba do
 * Ristretto aberta. Service workers MV3 não têm acesso à Web Audio API, então
 * o alarme do pomodoro e os lembretes de hábito passam por aqui.
 */

let current: HTMLAudioElement | null = null;

chrome.runtime.onMessage.addListener((message) => {
  if (message?.target !== "offscreen") return;

  if (message.type === "offscreen:play") {
    try {
      current?.pause();
    } catch {
      // ignora: o audio anterior pode já ter sido descartado
    }

    const audio = new Audio(chrome.runtime.getURL(message.src));
    audio.volume = Math.max(0, Math.min(1, message.volume ?? 1));
    current = audio;

    void audio.play().catch((error) => {
      console.error("[ristretto] offscreen não conseguiu tocar o som:", error);
    });

    // o offscreen document é caro de manter vivo; fecha depois do som
    audio.addEventListener("ended", () => {
      window.close();
    });
    setTimeout(() => window.close(), 30_000);
  }

  if (message.type === "offscreen:stop") {
    current?.pause();
    window.close();
  }
});
