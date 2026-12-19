"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  Check,
  Dices,
  ExternalLink,
  ImageOff,
  Link,
  LoaderCircle,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useT, type TranslationKey } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  CUSTOM_WALLPAPERS_STORAGE_KEY,
  DEFAULT_RANDOM_SETTINGS,
  DEFAULT_WALLPAPER,
  GHIBLI_SOURCE,
  RANDOM_SCOPES,
  RANDOM_WALLPAPER_STORAGE_KEY,
  WALLPAPER_COLLECTIONS,
  customWallpaper,
  isGradient,
  normalizeWallpaperUrl,
  pickRandomWallpaper,
  wallpaperLabel,
  type RandomScope,
  type RandomWallpaperSettings,
  type Wallpaper,
} from "@/lib/wallpapers";

interface Props {
  wallpaper: string;
  setWallpaper: (wallpaper: string) => void;
}

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

type CollectionId = keyof typeof WALLPAPER_COLLECTIONS | "custom";

const COLLECTIONS: CollectionId[] = ["image", "gif", "gradient", "custom"];

const collectionLabel = (id: CollectionId) =>
  `wallpaper.collection.${id}` as TranslationKey;

const scopeLabel = (scope: RandomScope) =>
  `wallpaper.scope.${scope}` as TranslationKey;

/**
 * Um link só entra depois de carregar de verdade: endereço de página, imagem
 * que saiu do ar ou host que barra hotlink viram aviso na hora de adicionar,
 * em vez de um quadrado cinza no desktop depois.
 *
 * O limite de tempo existe para o host que aceita a conexão e não responde:
 * sem ele o botão ficaria girando para sempre.
 */
function loadsAsImage(url: string, timeoutMs = 15000) {
  return new Promise<boolean>((resolve) => {
    const image = new Image();
    let timer = 0;

    const settle = (ok: boolean) => {
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(ok);
    };

    timer = window.setTimeout(() => settle(false), timeoutMs);
    image.onload = () => settle(true);
    image.onerror = () => settle(false);
    image.src = url;
  });
}

/** "media.giphy.com" em vez da URL inteira — o link já leva ao resto. */
function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

interface TileProps {
  wallpaper: Wallpaper;
  isSelected: boolean;
  onSelect: () => void;
  onDelete?: () => void;
}

function WallpaperTile({ wallpaper, isSelected, onSelect, onDelete }: TileProps) {
  const { t } = useT();
  const [failed, setFailed] = useState(false);
  const label = wallpaperLabel(wallpaper);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      aria-label={label || t("wallpaper.collection.custom")}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        "group relative cursor-pointer overflow-hidden rounded-lg border-2 transition-colors",
        isSelected ? "border-primary" : "border-transparent hover:border-border"
      )}
    >
      {isGradient(wallpaper.preview) ? (
        <div
          className="h-28 w-full"
          style={{ backgroundImage: wallpaper.preview }}
        />
      ) : failed ? (
        <div className="flex h-28 w-full flex-col items-center justify-center gap-1 bg-muted/60 px-2 text-center">
          <ImageOff className="h-4 w-4 text-muted-foreground" />
          <span className="text-[10px] leading-tight text-muted-foreground">
            {t("wallpaper.failed")}
          </span>
        </div>
      ) : (
        <img
          src={wallpaper.preview}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-28 w-full bg-muted/60 object-cover"
          onError={() => setFailed(true)}
        />
      )}

      {(label || wallpaper.credit) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-2 pb-1.5 pt-6 opacity-0 transition-opacity group-hover:opacity-100">
          <p className="truncate text-[11px] font-medium text-white">{label}</p>
          {wallpaper.credit && (
            <p className="truncate text-[10px] text-white/70">
              {wallpaper.credit}
            </p>
          )}
        </div>
      )}

      {isSelected && (
        <div className="absolute right-2 top-2 rounded-full bg-primary p-1 text-primary-foreground">
          <Check className="h-3.5 w-3.5" />
        </div>
      )}

      {wallpaper.source && (
        <a
          href={wallpaper.source}
          target="_blank"
          rel="noreferrer noopener"
          onClick={(event) => event.stopPropagation()}
          aria-label={`${t("wallpaper.source")}: ${hostOf(wallpaper.source)}`}
          title={`${t("wallpaper.source")}: ${hostOf(wallpaper.source)}`}
          className="absolute bottom-1.5 right-1.5 rounded-md bg-black/55 p-1 text-white opacity-0 transition-opacity hover:bg-black/80 focus-visible:opacity-100 group-hover:opacity-100"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}

      {onDelete && (
        <Button
          type="button"
          size="icon"
          variant="destructive"
          className="absolute left-1.5 top-1.5 h-6 w-6 min-w-0 p-0 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          aria-label={t("wallpaper.delete")}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}

export function SettingsWallpaperTab({ wallpaper, setWallpaper }: Props) {
  const { t } = useT();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [linkDraft, setLinkDraft] = useState("");
  const [checkingLink, setCheckingLink] = useState(false);

  const [customWallpapers, setCustomWallpapers] = useLocalStorage<string[]>(
    CUSTOM_WALLPAPERS_STORAGE_KEY,
    []
  );
  const [random, setRandom] = useLocalStorage<RandomWallpaperSettings>(
    RANDOM_WALLPAPER_STORAGE_KEY,
    DEFAULT_RANDOM_SETTINGS
  );

  const customs = useMemo(
    () => customWallpapers.map(customWallpaper),
    [customWallpapers]
  );

  const collections = useMemo(
    () => ({ ...WALLPAPER_COLLECTIONS, custom: customs }),
    [customs]
  );

  /**
   * Escolher um papel desliga o sorteio: senão a próxima abertura jogaria a
   * escolha fora, e o switch virando sozinho é o que explica isso sem texto.
   */
  const select = useCallback(
    (value: string) => {
      setWallpaper(value);
      if (random.enabled) setRandom({ ...random, enabled: false });
    },
    [random, setRandom, setWallpaper]
  );

  /**
   * Arquivo e link terminam no mesmo lugar: a lista de "Seus", com o papel já
   * aplicado. Repetido não entra duas vezes, mas ainda assim é aplicado, que é
   * o que quem colou de novo queria.
   */
  const addCustom = useCallback(
    (value: string) => {
      const known = customWallpapers.includes(value);

      if (!known) setCustomWallpapers([...customWallpapers, value]);
      select(value);

      if (known) {
        toast.info(t("wallpaper.alreadyAdded"));
        return;
      }

      toast.success(t("wallpaper.added"), {
        description: t("wallpaper.addedHint"),
      });
    },
    [customWallpapers, select, setCustomWallpapers, t]
  );

  const shuffle = useCallback(
    (scope: RandomScope) => {
      const next = pickRandomWallpaper(scope, customWallpapers, wallpaper);

      if (!next) {
        toast.error(t("wallpaper.scopeEmpty"), {
          description: t("wallpaper.scopeEmptyHint"),
        });
        return;
      }

      setWallpaper(next);
      toast.success(t("wallpaper.shuffled"));
    },
    [customWallpapers, setWallpaper, t, wallpaper]
  );

  const handleFileUpload = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      // o mesmo arquivo escolhido duas vezes seguidas não dispara `change`
      event.target.value = "";
      if (!file) return;

      if (!ALLOWED_TYPES.includes(file.type)) {
        toast.error(t("wallpaper.invalidType"), {
          description: t("wallpaper.invalidTypeHint"),
        });
        return;
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        toast.error(t("wallpaper.tooLarge"), {
          description: t("wallpaper.tooLargeHint"),
        });
        return;
      }

      const reader = new FileReader();

      reader.onload = (loaded) => {
        const result = loaded.target?.result;
        if (typeof result !== "string") {
          toast.error(t("wallpaper.readFailed"));
          return;
        }

        addCustom(result);
      };
      reader.onerror = () => toast.error(t("wallpaper.readFailed"));
      reader.readAsDataURL(file);
    },
    [addCustom, t]
  );

  const handleLinkSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();

      const url = normalizeWallpaperUrl(linkDraft);

      if (!url) {
        toast.error(t("wallpaper.invalidUrl"), {
          description: t("wallpaper.invalidUrlHint"),
        });
        return;
      }

      setCheckingLink(true);
      const loads = await loadsAsImage(url);
      setCheckingLink(false);

      if (!loads) {
        toast.error(t("wallpaper.linkFailed"), {
          description: t("wallpaper.linkFailedHint"),
        });
        return;
      }

      addCustom(url);
      setLinkDraft("");
    },
    [addCustom, linkDraft, t]
  );

  const handleCustomDelete = useCallback(
    (value: string) => {
      setCustomWallpapers((previous) =>
        previous.filter((item) => item !== value)
      );
      // o desktop ficaria apontando para um `data:` que não existe mais
      if (wallpaper === value) setWallpaper(DEFAULT_WALLPAPER);
    },
    [setCustomWallpapers, setWallpaper, wallpaper]
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="mb-1 text-xl font-bold">{t("wallpaper.title")}</h2>
        <p className="text-xs text-muted-foreground">{t("wallpaper.hint")}</p>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Dices className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <Label htmlFor="random-wallpaper" className="text-sm font-semibold">
                  {t("wallpaper.random")}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t("wallpaper.randomHint")}
                </p>
              </div>
            </div>
            <Switch
              id="random-wallpaper"
              checked={random.enabled}
              onCheckedChange={(enabled) => {
                setRandom({ ...random, enabled });
                if (enabled) shuffle(random.scope);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pl-8">
            <Label
              htmlFor="random-scope"
              className="text-xs text-muted-foreground"
            >
              {t("wallpaper.randomScope")}
            </Label>
            <Select
              value={random.scope}
              onValueChange={(scope) =>
                setRandom({ ...random, scope: scope as RandomScope })
              }
            >
              <SelectTrigger id="random-scope" className="h-8 w-44 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RANDOM_SCOPES.map((scope) => (
                  <SelectItem key={scope} value={scope} className="text-xs">
                    {t(scopeLabel(scope))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 bg-background/50 text-xs"
              onClick={() => shuffle(random.scope)}
            >
              <Dices className="mr-2 h-3.5 w-3.5" />
              {t("wallpaper.shuffle")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="image">
        <TabsList className="grid grid-cols-4 bg-muted/30">
          {COLLECTIONS.map((id) => (
            <TabsTrigger
              key={id}
              value={id}
              className="text-xs data-[state=active]:bg-background/70"
            >
              {t(collectionLabel(id))}
            </TabsTrigger>
          ))}
        </TabsList>

        {COLLECTIONS.map((id) => (
          <TabsContent key={id} value={id} className="mt-4 space-y-4">
            {id === "custom" && (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  {t("wallpaper.customHint")}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="bg-background/50"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    {t("wallpaper.upload")}
                  </Button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept={ALLOWED_TYPES.join(",")}
                    onChange={handleFileUpload}
                  />

                  <form
                    onSubmit={handleLinkSubmit}
                    className="flex min-w-60 flex-1 items-center gap-2"
                  >
                    <Input
                      type="text"
                      inputMode="url"
                      autoComplete="off"
                      spellCheck={false}
                      value={linkDraft}
                      onChange={(event) => setLinkDraft(event.target.value)}
                      placeholder={t("wallpaper.linkPlaceholder")}
                      aria-label={t("wallpaper.linkLabel")}
                      className="h-10 bg-background/50 text-sm"
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      className="shrink-0 bg-background/50"
                      disabled={checkingLink || linkDraft.trim().length === 0}
                    >
                      {checkingLink ? (
                        <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Link className="mr-2 h-4 w-4" />
                      )}
                      {checkingLink
                        ? t("wallpaper.checkingLink")
                        : t("wallpaper.addLink")}
                    </Button>
                  </form>
                </div>
              </div>
            )}

            {collections[id].length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                {t("wallpaper.customEmpty")}
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {collections[id].map((item) => (
                  <WallpaperTile
                    key={item.id}
                    wallpaper={item}
                    isSelected={wallpaper === item.value}
                    onSelect={() => select(item.value)}
                    onDelete={
                      id === "custom"
                        ? () => handleCustomDelete(item.value)
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      <div className="space-y-2 border-t border-border pt-4">
        <h3 className="text-xs font-semibold">{t("wallpaper.credits")}</h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("wallpaper.creditsBody")}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("wallpaper.online")}
        </p>
        <a
          href={GHIBLI_SOURCE}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
        >
          {t("wallpaper.creditsLink")}
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
