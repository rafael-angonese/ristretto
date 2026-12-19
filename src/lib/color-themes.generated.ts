/**
 * O catálogo de paletas: metadados e swatches que o seletor renderiza.
 *
 * Anda junto de `src/styles/themes.css` (as variáveis de cada paleta) e de
 * `public/theme-boot.js` (o fundo do boot) — uma paleta só existe de verdade
 * quando está nos três.
 */

export type ColorThemeId = string;

export interface ColorThemeSwatches {
  /** [primary, accent, background] em hex, para as miniaturas do seletor. */
  light: string[];
  dark: string[];
}

export interface ColorThemeMeta {
  id: ColorThemeId;
  label: string;
  swatches: ColorThemeSwatches;
}

export interface ColorThemeGroup {
  id: string;
  /** Rótulo em inglês; a UI traduz por `settings.colorTheme.group.<id>`. */
  label: string;
  themes: ColorThemeMeta[];
}

export const COLOR_THEME_GROUPS: ColorThemeGroup[] = [
  {
    "id": "coffee",
    "label": "Coffee",
    "themes": [
      {
        "id": "ristretto",
        "label": "Ristretto",
        "swatches": {
          "light": [
            "#321b14",
            "#f0dfc9",
            "#fff9f0"
          ],
          "dark": [
            "#b97845",
            "#5a3225",
            "#321b14"
          ]
        }
      },
      {
        "id": "latte",
        "label": "Latte",
        "swatches": {
          "light": [
            "#8839ef",
            "#ccd0da",
            "#eff1f5"
          ],
          "dark": [
            "#89b4fa",
            "#45475a",
            "#1e1e2e"
          ]
        }
      },
      {
        "id": "frappe",
        "label": "Frappé",
        "swatches": {
          "light": [
            "#8839ef",
            "#ccd0da",
            "#eff1f5"
          ],
          "dark": [
            "#81c8be",
            "#51576d",
            "#303446"
          ]
        }
      },
      {
        "id": "macchiato",
        "label": "Macchiato",
        "swatches": {
          "light": [
            "#8839ef",
            "#ccd0da",
            "#eff1f5"
          ],
          "dark": [
            "#b7bdf8",
            "#494d64",
            "#24273a"
          ]
        }
      },
      {
        "id": "mocha",
        "label": "Mocha",
        "swatches": {
          "light": [
            "#8839ef",
            "#ccd0da",
            "#eff1f5"
          ],
          "dark": [
            "#cba6f7",
            "#45475a",
            "#1e1e2e"
          ]
        }
      }
    ]
  },
  {
    "id": "neutral",
    "label": "Neutral",
    "themes": [
      {
        "id": "modern-minimal",
        "label": "Modern Minimal",
        "swatches": {
          "light": [
            "#3b82f6",
            "#e0f2fe",
            "#ffffff"
          ],
          "dark": [
            "#3b82f6",
            "#1e3a8a",
            "#171717"
          ]
        }
      },
      {
        "id": "clean-slate",
        "label": "Clean Slate",
        "swatches": {
          "light": [
            "#6366f1",
            "#e0e7ff",
            "#f8fafc"
          ],
          "dark": [
            "#818cf8",
            "#374151",
            "#0f172a"
          ]
        }
      },
      {
        "id": "graphite",
        "label": "Graphite",
        "swatches": {
          "light": [
            "#606060",
            "#c0c0c0",
            "#f0f0f0"
          ],
          "dark": [
            "#a0a0a0",
            "#404040",
            "#1a1a1a"
          ]
        }
      },
      {
        "id": "mono",
        "label": "Mono",
        "swatches": {
          "light": [
            "#737373",
            "#f5f5f5",
            "#ffffff"
          ],
          "dark": [
            "#737373",
            "#404040",
            "#0a0a0a"
          ]
        }
      }
    ]
  },
  {
    "id": "warm",
    "label": "Warm",
    "themes": [
      {
        "id": "caffeine",
        "label": "Caffeine",
        "swatches": {
          "light": [
            "#644a40",
            "#e8e8e8",
            "#f9f9f9"
          ],
          "dark": [
            "#ffe0c2",
            "#2a2a2a",
            "#111111"
          ]
        }
      },
      {
        "id": "mocha-mousse",
        "label": "Mocha Mousse",
        "swatches": {
          "light": [
            "#a37764",
            "#e4c7b8",
            "#f1f0e5"
          ],
          "dark": [
            "#c39e88",
            "#baab92",
            "#2d2521"
          ]
        }
      },
      {
        "id": "tangerine",
        "label": "Tangerine",
        "swatches": {
          "light": [
            "#e05d38",
            "#d6e4f0",
            "#e8ebed"
          ],
          "dark": [
            "#e05d38",
            "#2a3656",
            "#1c2433"
          ]
        }
      },
      {
        "id": "amber-minimal",
        "label": "Amber Minimal",
        "swatches": {
          "light": [
            "#f59e0b",
            "#fffbeb",
            "#ffffff"
          ],
          "dark": [
            "#f59e0b",
            "#92400e",
            "#171717"
          ]
        }
      },
      {
        "id": "sunset-horizon",
        "label": "Sunset Horizon",
        "swatches": {
          "light": [
            "#ff7e5f",
            "#feb47b",
            "#fff9f5"
          ],
          "dark": [
            "#ff7e5f",
            "#feb47b",
            "#2a2024"
          ]
        }
      }
    ]
  },
  {
    "id": "nature",
    "label": "Nature",
    "themes": [
      {
        "id": "nature",
        "label": "Nature",
        "swatches": {
          "light": [
            "#2e7d32",
            "#c8e6c9",
            "#f8f5f0"
          ],
          "dark": [
            "#4caf50",
            "#388e3c",
            "#1c2a1f"
          ]
        }
      },
      {
        "id": "ocean-breeze",
        "label": "Ocean Breeze",
        "swatches": {
          "light": [
            "#22c55e",
            "#d1fae5",
            "#f0f8ff"
          ],
          "dark": [
            "#34d399",
            "#374151",
            "#0f172a"
          ]
        }
      },
      {
        "id": "perpetuity",
        "label": "Perpetuity",
        "swatches": {
          "light": [
            "#06858e",
            "#c9e5e7",
            "#e8f0f0"
          ],
          "dark": [
            "#4de8e8",
            "#164955",
            "#0a1a20"
          ]
        }
      },
      {
        "id": "kodama-grove",
        "label": "Kodama Grove",
        "swatches": {
          "light": [
            "#8d9d4f",
            "#dbc894",
            "#e4d7b0"
          ],
          "dark": [
            "#8a9f7b",
            "#a18f5c",
            "#3a3529"
          ]
        }
      }
    ]
  },
  {
    "id": "cosmic",
    "label": "Cosmic",
    "themes": [
      {
        "id": "violet-bloom",
        "label": "Violet Bloom",
        "swatches": {
          "light": [
            "#7033ff",
            "#e2ebff",
            "#fdfdfd"
          ],
          "dark": [
            "#8c5cff",
            "#1e293b",
            "#1a1b1e"
          ]
        }
      },
      {
        "id": "amethyst-haze",
        "label": "Amethyst Haze",
        "swatches": {
          "light": [
            "#8a79ab",
            "#e6a5b8",
            "#f8f7fa"
          ],
          "dark": [
            "#a995c9",
            "#372e3f",
            "#1a1823"
          ]
        }
      },
      {
        "id": "cosmic-night",
        "label": "Cosmic Night",
        "swatches": {
          "light": [
            "#6e56cf",
            "#d8e6ff",
            "#f5f5ff"
          ],
          "dark": [
            "#a48fff",
            "#303060",
            "#0f0f1a"
          ]
        }
      },
      {
        "id": "midnight-bloom",
        "label": "Midnight Bloom",
        "swatches": {
          "light": [
            "#6c5ce7",
            "#8b9467",
            "#f9f9f9"
          ],
          "dark": [
            "#6c5ce7",
            "#6495ed",
            "#1a1d23"
          ]
        }
      },
      {
        "id": "northern-lights",
        "label": "Northern Lights",
        "swatches": {
          "light": [
            "#34a85a",
            "#66d9ef",
            "#f9f9fa"
          ],
          "dark": [
            "#34a85a",
            "#6495ed",
            "#1a1d23"
          ]
        }
      }
    ]
  },
  {
    "id": "playful",
    "label": "Playful",
    "themes": [
      {
        "id": "bubblegum",
        "label": "Bubblegum",
        "swatches": {
          "light": [
            "#d04f99",
            "#fbe2a7",
            "#f6e6ee"
          ],
          "dark": [
            "#fbe2a7",
            "#c67b96",
            "#12242e"
          ]
        }
      },
      {
        "id": "candyland",
        "label": "Candyland",
        "swatches": {
          "light": [
            "#ffc0cb",
            "#ffff00",
            "#f7f9fa"
          ],
          "dark": [
            "#ff99cc",
            "#87ceeb",
            "#1a1d23"
          ]
        }
      },
      {
        "id": "pastel-dreams",
        "label": "Pastel Dreams",
        "swatches": {
          "light": [
            "#a78bfa",
            "#f3e5f5",
            "#f7f3f9"
          ],
          "dark": [
            "#c0aafd",
            "#4a3d5a",
            "#1c1917"
          ]
        }
      },
      {
        "id": "soft-pop",
        "label": "Soft Pop",
        "swatches": {
          "light": [
            "#4f46e5",
            "#f59e0b",
            "#f7f9f3"
          ],
          "dark": [
            "#818cf8",
            "#fcd34d",
            "#000000"
          ]
        }
      },
      {
        "id": "quantum-rose",
        "label": "Quantum Rose",
        "swatches": {
          "light": [
            "#e6067a",
            "#ffc1e3",
            "#fff0f8"
          ],
          "dark": [
            "#ff6bef",
            "#5a1f5d",
            "#1a0922"
          ]
        }
      }
    ]
  },
  {
    "id": "bold",
    "label": "Bold",
    "themes": [
      {
        "id": "neo-brutalism",
        "label": "Neo Brutalism",
        "swatches": {
          "light": [
            "#ff3333",
            "#0066ff",
            "#ffffff"
          ],
          "dark": [
            "#ff6666",
            "#3399ff",
            "#000000"
          ]
        }
      },
      {
        "id": "cyberpunk",
        "label": "Cyberpunk",
        "swatches": {
          "light": [
            "#ff00c8",
            "#00ffcc",
            "#f8f9fa"
          ],
          "dark": [
            "#ff00c8",
            "#00ffcc",
            "#0c0c1d"
          ]
        }
      },
      {
        "id": "retro-arcade",
        "label": "Retro Arcade",
        "swatches": {
          "light": [
            "#d33682",
            "#cb4b16",
            "#fdf6e3"
          ],
          "dark": [
            "#d33682",
            "#cb4b16",
            "#002b36"
          ]
        }
      },
      {
        "id": "starry-night",
        "label": "Starry Night",
        "swatches": {
          "light": [
            "#3a5ba0",
            "#6ea3c1",
            "#f5f7fa"
          ],
          "dark": [
            "#3a5ba0",
            "#bccdf0",
            "#181a24"
          ]
        }
      }
    ]
  },
  {
    "id": "paper",
    "label": "Paper",
    "themes": [
      {
        "id": "notebook",
        "label": "Notebook",
        "swatches": {
          "light": [
            "#606060",
            "#f3eac8",
            "#f9f9f9"
          ],
          "dark": [
            "#b0b0b0",
            "#e0e0e0",
            "#2b2b2b"
          ]
        }
      },
      {
        "id": "vintage-paper",
        "label": "Vintage Paper",
        "swatches": {
          "light": [
            "#a67c52",
            "#d4c8aa",
            "#f5f1e6"
          ],
          "dark": [
            "#c0a080",
            "#59493e",
            "#2d2621"
          ]
        }
      },
      {
        "id": "elegant-luxury",
        "label": "Elegant Luxury",
        "swatches": {
          "light": [
            "#9b2c2c",
            "#fef3c7",
            "#faf7f5"
          ],
          "dark": [
            "#b91c1c",
            "#b45309",
            "#1c1917"
          ]
        }
      }
    ]
  }
];
