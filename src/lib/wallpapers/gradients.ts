/**
 * Os únicos papéis de parede que funcionam offline além dos dois embutidos —
 * é CSS, não chega nada pela rede. Paleta de `brand/identity/BRAND-GUIDELINES.md`
 * nos sete primeiros; os outros são as cores dos filmes.
 *
 * Os de malha empilham radiais sobre uma base: a última camada é um gradiente
 * de cor única porque `background-image` não aceita cor solta.
 */

import type { GradientSeed } from "./types";

export const GRADIENTS: GradientSeed[] = [
  {
    id: "gradient-ristretto",
    title: "Ristretto",
    css: "linear-gradient(160deg, #493027 0%, #76513E 55%, #D5A477 100%)",
  },
  {
    id: "gradient-latte",
    title: "Latte",
    css: "linear-gradient(160deg, #F8F1E7 0%, #EADCC8 50%, #D5A477 100%)",
  },
  {
    id: "gradient-oat-milk",
    title: "Oat Milk",
    css: "linear-gradient(200deg, #EADCC8 0%, #B88D70 100%)",
  },
  {
    id: "gradient-caramel",
    title: "Caramel",
    css: "linear-gradient(135deg, #D5A477 0%, #E9BBA6 50%, #F0D99C 100%)",
  },
  {
    id: "gradient-sage",
    title: "Muted Sage",
    css: "linear-gradient(160deg, #A8B39A 0%, #EADCC8 100%)",
  },
  {
    id: "gradient-peach",
    title: "Dusty Peach",
    css: "linear-gradient(135deg, #E9BBA6 0%, #F8F1E7 100%)",
  },
  {
    id: "gradient-midnight-brew",
    title: "Midnight Brew",
    css: "linear-gradient(160deg, #1B1310 0%, #493027 60%, #76513E 100%)",
  },
  {
    id: "gradient-ghibli-sky",
    title: "Summer Sky",
    css: "linear-gradient(180deg, #6FAEE4 0%, #CFE6F5 58%, #F6E3C5 100%)",
  },
  {
    id: "gradient-forest",
    title: "Forest Floor",
    css: "linear-gradient(160deg, #1F3D2B 0%, #3F6B45 55%, #8FB37A 100%)",
  },
  {
    id: "gradient-sunset",
    title: "Sunset at Sea",
    css: "linear-gradient(180deg, #3A2A52 0%, #A05A6A 50%, #F2A65A 100%)",
  },
  {
    id: "gradient-rain",
    title: "Rainy Window",
    css: "linear-gradient(200deg, #2B3440 0%, #55636F 55%, #9FB0B8 100%)",
  },
  {
    id: "gradient-butter",
    title: "Soft Butter",
    css: "linear-gradient(135deg, #F0D99C 0%, #F8F1E7 100%)",
  },
  {
    id: "gradient-mesh-espresso",
    title: "Espresso Mesh",
    css: [
      "radial-gradient(at 18% 18%, #D5A477 0px, transparent 55%)",
      "radial-gradient(at 82% 8%, #A8B39A 0px, transparent 50%)",
      "radial-gradient(at 8% 85%, #E9BBA6 0px, transparent 48%)",
      "linear-gradient(#493027, #493027)",
    ].join(", "),
  },
  {
    id: "gradient-mesh-dawn",
    title: "Dawn Mesh",
    css: [
      "radial-gradient(at 12% 22%, #F0D99C 0px, transparent 52%)",
      "radial-gradient(at 78% 18%, #E9BBA6 0px, transparent 50%)",
      "radial-gradient(at 55% 92%, #B88D70 0px, transparent 55%)",
      "linear-gradient(#F8F1E7, #F8F1E7)",
    ].join(", "),
  },
  {
    id: "gradient-mesh-night",
    title: "Night Mesh",
    css: [
      "radial-gradient(at 22% 78%, #3F6B45 0px, transparent 52%)",
      "radial-gradient(at 85% 28%, #55636F 0px, transparent 50%)",
      "radial-gradient(at 48% 8%, #76513E 0px, transparent 48%)",
      "linear-gradient(#141018, #141018)",
    ].join(", "),
  },
];
