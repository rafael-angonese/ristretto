"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/lib/toast";
import {
  normalizeRedirectUrl,
  readNewTabSettings,
  saveNewTabSettings,
  type NewTabMode,
  type NewTabSettings as NewTabSettingsType,
} from "@/lib/newtab-mode";
import { useT, type TranslationKey } from "@/lib/i18n";

const MODE_OPTIONS = [
  { value: "ristretto", labelKey: "newtab.ristrettoOption", hintKey: "newtab.ristrettoHint" },
  { value: "native", labelKey: "newtab.native", hintKey: "newtab.nativeHint" },
  { value: "blank", labelKey: "newtab.blank", hintKey: "newtab.blankHint" },
  { value: "url", labelKey: "newtab.url", hintKey: "newtab.urlHint" },
] as const satisfies readonly {
  value: NewTabMode;
  labelKey: TranslationKey;
  hintKey: TranslationKey;
}[];

export function NewTabSettings() {
  const { t } = useT();

  const [settings, setSettings] =
    useState<NewTabSettingsType>(readNewTabSettings);
  const [urlDraft, setUrlDraft] = useState(() => settings.url);
  const [urlError, setUrlError] = useState(false);

  const update = (patch: Partial<NewTabSettingsType>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveNewTabSettings(next);
  };

  const changeMode = (mode: NewTabMode) => {
    update({ mode });

    toast.success(t("newtab.updated"), {
      description:
        mode === "ristretto"
          ? t("newtab.ristretto")
          : t("newtab.applies"),
    });
  };

  const commitUrl = () => {
    const normalized = normalizeRedirectUrl(urlDraft);

    if (!normalized) {
      setUrlError(urlDraft.trim().length > 0);
      update({ url: "" });
      return;
    }

    setUrlError(false);
    setUrlDraft(normalized);
    update({ url: normalized });
  };

  const hintKey = MODE_OPTIONS.find(
    (option) => option.value === settings.mode
  )?.hintKey;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("newtab.title")}</CardTitle>
        <CardDescription>
          {t("newtab.chooseHint")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="newtab-mode">{t("newtab.show")}</Label>
          <Select value={settings.mode} onValueChange={changeMode}>
            <SelectTrigger id="newtab-mode" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hintKey && (
            <p className="text-sm text-muted-foreground">{t(hintKey)}</p>
          )}
        </div>

        {settings.mode === "url" && (
          <div className="space-y-2">
            <Label htmlFor="newtab-url">{t("newtab.website")}</Label>
            <Input
              id="newtab-url"
              type="url"
              inputMode="url"
              placeholder="example.com"
              value={urlDraft}
              onChange={(event) => setUrlDraft(event.target.value)}
              onBlur={commitUrl}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitUrl();
              }}
            />
            {urlError ? (
              <Alert className="border bg-yellow-500/20">
                <AlertDescription>
                  Use a full http:// or https:// address. Until then, new tabs
                  open blank.
                </AlertDescription>
              </Alert>
            ) : (
              <p className="text-sm text-muted-foreground">
                Leave it empty to keep new tabs blank.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
