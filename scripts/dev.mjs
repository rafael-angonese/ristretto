/**
 * Build em watch para desenvolvimento da extensão.
 *
 * `vite` (dev server) não serve aqui: o Chrome carrega a extensão de `dist/`,
 * então o que precisamos é de build real, incremental, no disco. Este script
 * sobe os builds do projeto em paralelo — todos escrevendo no mesmo `dist/` —
 * e copia `public/` quando só ele muda.
 *
 * Todo config novo precisa entrar em `alvos`: a pasta é limpa aqui embaixo, e
 * um bundle que ficou de fora simplesmente não existe em dev — o que falha
 * longe daqui, na hora de injetar.
 *
 * Uso: npm run dev  →  chrome://extensions → "Carregar sem compactação" em
 * dist/ → depois de cada rebuild, basta clicar em recarregar na extensão.
 */
import { build } from "vite";
import { cp, rm } from "node:fs/promises";
import { watch as watchDir } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = path.join(root, "dist");
const publicDir = path.join(root, "public");

const c = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

const hora = () =>
  c.dim(new Date().toTimeString().slice(0, 8));

/** Opções comuns a todos os builds em modo dev. */
const dev = {
  build: {
    // dist é limpo uma única vez, aqui embaixo: os builds dividem a pasta e
    // um `emptyOutDir` em watch apagaria o resultado dos outros
    emptyOutDir: false,
    minify: false,
    sourcemap: true,
    watch: {},
  },
};

const alvos = [
  {
    nome: "app",
    configFile: path.join(root, "vite.config.ts"),
    config: {
      ...dev,
      build: {
        ...dev.build,
        rollupOptions: {
          output: {
            // sem hash no dev: com `emptyOutDir: false` cada rebuild deixaria
            // um arquivo novo para trás e dist viraria um lixão
            entryFileNames: (chunk) =>
              chunk.name === "background" ? "background.js" : "assets/[name].js",
            chunkFileNames: "assets/[name].js",
            assetFileNames: "assets/[name][extname]",
          },
        },
      },
    },
  },
  {
    nome: "float-player",
    configFile: path.join(root, "vite.content.config.ts"),
    config: dev,
  },
  {
    nome: "dock",
    configFile: path.join(root, "vite.dock.config.ts"),
    config: dev,
  },
  {
    nome: "draw",
    configFile: path.join(root, "vite.draw.config.ts"),
    config: dev,
  },
];

const watchers = [];
const pendentes = new Set(alvos.map((a) => a.nome));
let primeiraRodada = true;

function prontoNaPrimeiraRodada() {
  if (!primeiraRodada || pendentes.size > 0) return;
  primeiraRodada = false;
  console.log(
    `\n${c.green("✔")} build inicial pronto — carregue ${c.bold("dist/")} em ${c.cyan("chrome://extensions")}` +
      `\n${c.dim("  a cada rebuild: clique em recarregar na extensão (nova aba? feche e abra de novo)")}\n`,
  );
}

async function iniciar(alvo) {
  const watcher = await build({
    root,
    configFile: alvo.configFile,
    logLevel: "warn",
    ...alvo.config,
  });

  watcher.on("event", (ev) => {
    if (ev.code === "BUNDLE_START") {
      if (!primeiraRodada) console.log(`${hora()} ${c.cyan("↻")} ${alvo.nome}`);
    } else if (ev.code === "BUNDLE_END") {
      ev.result?.close();
      pendentes.delete(alvo.nome);
      if (!primeiraRodada) {
        console.log(`${hora()} ${c.green("✔")} ${alvo.nome} ${c.dim(`${ev.duration}ms`)}`);
      }
      prontoNaPrimeiraRodada();
    } else if (ev.code === "ERROR") {
      pendentes.delete(alvo.nome);
      console.error(`${hora()} ${c.red("✖")} ${alvo.nome}: ${ev.error.message}`);
      prontoNaPrimeiraRodada();
    }
  });

  watchers.push(watcher);
}

/**
 * O build principal copia `public/` a cada rebuild, mas mexer só no manifest
 * (ou num som/ícone) não dispara rebuild nenhum — daí este watcher à parte.
 */
function observarPublic() {
  const fila = new Set();
  let timer;

  watchDir(publicDir, { recursive: true }, (_evento, arquivo) => {
    if (!arquivo) return;
    fila.add(arquivo.toString());
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const arquivos = [...fila];
      fila.clear();
      for (const rel of arquivos) {
        try {
          await cp(path.join(publicDir, rel), path.join(dist, rel), {
            recursive: true,
          });
          console.log(`${hora()} ${c.green("✔")} public/${rel}`);
        } catch (erro) {
          // apagado entre o evento e a cópia: nada a fazer
          if (erro.code !== "ENOENT") console.error(`${hora()} ${c.red("✖")} public/${rel}: ${erro.message}`);
        }
      }
    }, 50);
  });
}

async function encerrar() {
  await Promise.allSettled(watchers.map((w) => w.close()));
  process.exit(0);
}

process.on("SIGINT", encerrar);
process.on("SIGTERM", encerrar);

await rm(dist, { recursive: true, force: true });
console.log(`${c.bold("ristretto dev")} ${c.dim("— build em watch, saída em dist/")}\n`);
for (const alvo of alvos) await iniciar(alvo);
observarPublic();
