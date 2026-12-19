"use client";

/**
 * A marca do Ristretto em SVG inline — o mesmo desenho dos ícones da
 * extensão (`public/icons/`), mas vetorial, para ficar nítido em qualquer
 * densidade de tela e acompanhar o tamanho que o CSS mandar.
 *
 * O conceito: um "r" minúsculo em creme sobre o tile espresso, com a faixa de
 * crema embaixo — a haste mergulha nela e vira a dose, de onde o nome vem.
 * Um ristretto é um espresso restrito: menos água, mesma dose.
 *
 * As cores da marca são literais de propósito. Paleta é do produto, logo não:
 * trocar o tema não pode repintar a marca — por isso nada de `currentColor`
 * aqui dentro (o glifo e o logotipo, de uma cor só, são a exceção: existem
 * justamente para herdar a cor do texto ao lado).
 */

const ESPRESSO = "#321B14";
const CARAMEL = "#B97845";
const CREAM = "#FFF9F0";

interface BrandProps {
  className?: string;
  /**
   * Nome acessível. Sem ele a marca é decorativa — que é o caso sempre que o
   * nome "Ristretto" já está escrito ao lado.
   */
  title?: string;
}

/** Atributos de acessibilidade: ou a marca tem nome, ou some para o leitor. */
function a11y(title?: string) {
  return title
    ? { role: "img" as const, "aria-label": title }
    : { "aria-hidden": true as const, focusable: false as const };
}

/**
 * O símbolo completo, em cores, com o tile. É o que vai onde cabe um ícone de
 * app: cabeçalho do popup, tela Sobre, listas.
 */
export function RistrettoMark({ className, title }: BrandProps) {
  return (
    <svg viewBox="0 0 256 256" className={className} {...a11y(title)}>
      <rect width="256" height="256" rx="60" fill={ESPRESSO} />
      {/* a crema: acompanha o raio do tile para não vazar nos cantos */}
      <path
        d="M0 180 H256 V196 A60 60 0 0 1 196 256 H60 A60 60 0 0 1 0 196 Z"
        fill={CARAMEL}
      />
      <g fill="none" stroke={CREAM} strokeWidth="44" strokeLinecap="round">
        <path d="M86 72 V192" />
        <path d="M86 150 A78 78 0 0 1 177.54 73.18" />
      </g>
      {/* a parte submersa da haste — mesma largura dela, terminal redondo */}
      <path d="M64 180 V192 A22 22 0 0 0 108 192 V180 Z" fill={ESPRESSO} />
    </svg>
  );
}

/**
 * O monograma sozinho, numa cor só, herdando a cor do texto.
 *
 * Sem tile e sem crema de propósito: abaixo de ~20 px as três cores viram
 * borra, e a contraforma do "r" é o que ainda identifica a marca. É a versão
 * para a barra de menus e para qualquer lugar onde ele convive com ícones de
 * interface.
 */
export function RistrettoGlyph({ className, title }: BrandProps) {
  return (
    <svg viewBox="0 0 256 256" className={className} {...a11y(title)}>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="42"
        strokeLinecap="round"
      >
        <path d="M78 48 V208" />
        <path d="M78 140 A86 86 0 0 1 178.93 55.31" />
      </g>
    </svg>
  );
}

/**
 * O logotipo desenhado — geométrico monolinear, caixa-baixa, terminais
 * semicirculares. Não é fonte: é desenho, e por isso mora aqui em vez de ser
 * um `<span>` com `font-family`.
 *
 * A grade: altura-x 100 (y 60 → 160), ascendente em y 20, traço 20. O traço é
 * 20 % da altura-x — leve o bastante para as contraformas do "e", do "s" e do
 * "o" continuarem abertas a 11 px, que é o tamanho que ele tem no popup.
 *
 * O espaçamento é por par, não uniforme: "ri" e "tr" pedem mais ar porque o
 * braço do "r" termina alto e deixa o pé aberto; "tt" pede mais ainda, senão
 * as duas travessas viram uma barra só. Mexer num número aqui é mexer na
 * legibilidade — confira a 11 px antes de dar por bom.
 */
export function RistrettoWordmark({ className, title }: BrandProps) {
  return (
    <svg viewBox="0 0 846 180" className={className} {...a11y(title)}>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="20"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 60 V160" />
        <path d="M20 96 A34 34 0 0 1 65.63 64.05" />
        <path d="M114 60 V160" />
        {/* o pingo do i: disco cheio, não traço — some se virar stroke */}
        <circle cx="114" cy="28" r="12" fill="currentColor" stroke="none" />
        <path d="M204.4 75.9 A26 20 0 1 0 186 110 A26 20 0 1 1 167.6 144.1" />
        <path d="M276 20 V160" />
        <path d="M254 60 H304" />
        <path d="M350 60 V160" />
        <path d="M350 96 A34 34 0 0 1 395.63 64.05" />
        <path d="M434 110 H514" />
        <path d="M514 110 A40 40 0 1 0 487.68 147.59" />
        <path d="M576 20 V160" />
        <path d="M554 60 H604" />
        <path d="M678 20 V160" />
        <path d="M656 60 H706" />
        <path d="M746 110 A40 40 0 1 1 826 110 A40 40 0 1 1 746 110" />
      </g>
    </svg>
  );
}
