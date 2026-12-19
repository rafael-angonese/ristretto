"use client";

import { motion } from "framer-motion";
import { Sun, Moon, Monitor, Type, Languages } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LOCALES, useT } from "@/lib/i18n";
import { ColorThemePicker } from "@/components/settings/ColorThemePicker";
import { WallpaperAdjustments } from "@/components/settings/WallpaperAdjustments";
import { ClockSettingsCard } from "@/components/settings/clock-settings";

interface Props {
  font: string;
  setFont: (font: string) => void;
  theme: string;
  setTheme: (theme: string) => void;
  setSystemTheme: (theme: string) => void;
}

const fonts = [
  { value: "font-satoshi", label: "Satoshi (Default)" },
  { value: "font-serif", label: "Serif (Gambetta)" },
  { value: "font-mono", label: "Monospace" },
  { value: "font-general-sans", label: "General Sans" },
  { value: "font-chillax", label: "Chillax" },
  { value: "font-sentient", label: "Sentient" },
  { value: "font-gambetta", label: "Gambetta" },
  { value: "font-excalifont", label: "Excalifont" },
];

const themes = [
  { value: "light", key: "settings.theme.light", icon: Sun },
  { value: "dark", key: "settings.theme.dark", icon: Moon },
  { value: "system", key: "settings.theme.system", icon: Monitor },
] as const;

export function SettingsAppearanceTab({
  font,
  setFont,
  theme,
  setTheme,
  setSystemTheme,
}: Props) {
  const { t, locale, setLocale } = useT();

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-4">
              <Monitor className="h-5 w-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">{t("settings.theme")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("settings.themeHint")}
                </p>
              </div>
            </div>
            <RadioGroup
              value={theme}
              onValueChange={setTheme}
              className="flex flex-wrap gap-2"
            >
              {themes.map((option) => {
                const Icon = option.icon;
                return (
                  <Label
                    key={option.value}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-lg cursor-pointer transition-colors",
                      theme === option.value
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-muted"
                    )}
                  >
                    <RadioGroupItem
                      value={option.value}
                      id={`theme-${option.value}`}
                      className="sr-only"
                    />
                    <Icon className="h-4 w-4" />
                    <span>{t(option.key)}</span>
                  </Label>
                );
              })}
            </RadioGroup>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
      >
        <ColorThemePicker />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <WallpaperAdjustments />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.3 }}
      >
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-4">
              <Languages className="h-5 w-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">
                  {t("settings.language")}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t("settings.languageHint")}
                </p>
              </div>
            </div>
            <Select
              value={locale}
              onValueChange={(value) => setLocale(value as typeof locale)}
            >
              <SelectTrigger className="w-[240px] bg-background/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background/90 backdrop-blur-md">
                {LOCALES.map((option) => (
                  <SelectItem key={option} value={option}>
                    {t(`lang.${option}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.4 }}
      >
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-4">
              <Type className="h-5 w-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">{t("settings.font")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("settings.fontHint")}
                </p>
              </div>
            </div>
            <Select value={font} onValueChange={setFont}>
              <SelectTrigger className="w-[240px] bg-background/50">
                <SelectValue placeholder={t("settings.fontPlaceholder")} />
              </SelectTrigger>
              <SelectContent className="bg-background/90 backdrop-blur-md">
                {fonts.map((f) => (
                  <SelectItem key={f.value} value={f.value} className={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.5 }}
      >
        <ClockSettingsCard />
      </motion.div>
    </div>
  );
}
