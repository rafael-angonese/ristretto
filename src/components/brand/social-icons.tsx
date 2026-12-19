"use client";

/**
 * GitHub e LinkedIn em SVG inline.
 *
 * Por que moram aqui: o lucide removeu os ícones de marca na 1.0 (são logos
 * registrados, não ícones de interface). Trocar por algo genérico — um
 * `Code`, um `ExternalLink` — perderia o reconhecimento imediato que é todo o
 * ponto de um link de rede social, então o desenho veio junto.
 *
 * São os mesmos traçados que o lucide usava, com as mesmas métricas (grade
 * 24×24, traço 2, terminais redondos, `currentColor`): eles convivem com
 * `Coffee` e `Star` na mesma lista, e qualquer diferença de peso ou de caixa
 * apareceria como desalinhamento.
 */

interface SocialIconProps {
  className?: string;
  /**
   * Nome acessível. Sem ele o ícone é decorativo — que é o caso nas listas de
   * links, onde o nome da rede já está escrito ao lado.
   */
  title?: string;
}

/** Atributos de acessibilidade: ou o ícone tem nome, ou some para o leitor. */
function a11y(title?: string) {
  return title
    ? { role: "img" as const, "aria-label": title }
    : { "aria-hidden": true as const, focusable: false as const };
}

/** Atributos de desenho do lucide, para o peso bater com o resto da lista. */
const strokeProps = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function Github({ className, title }: SocialIconProps) {
  return (
    <svg {...strokeProps} className={className} {...a11y(title)}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

export function Linkedin({ className, title }: SocialIconProps) {
  return (
    <svg {...strokeProps} className={className} {...a11y(title)}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}
