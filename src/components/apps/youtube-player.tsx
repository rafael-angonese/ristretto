"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Play,
  Plus,
  Trash2,
  Check,
  X,
  Pencil,
  ListVideo,
  PlayCircle,
  Pin,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { useT } from "@/lib/i18n";
import {
  ensureSiteAccess,
  hasYouTubeAccess,
  isExtension,
  lastPopOutError,
  openYouTubeWindow,
  popOutPlayer,
  requestYouTubeAccess,
} from "@/lib/extension";

/**
 * Gerenciador de links de mídia — YouTube e qualquer outro site.
 *
 * O vídeo NÃO toca aqui dentro: o YouTube recusa embeds vindos de origem
 * `chrome-extension://` (erro 153/152) em qualquer variação — nocookie,
 * `origin`, `widget_referrer` ou referrer reescrito. O mesmo vídeo, no mesmo
 * navegador, toca normalmente a partir de uma página https.
 *
 * Então a playlist vive aqui e o play abre uma janela dedicada do navegador no
 * próprio YouTube, reaproveitada a cada vídeo.
 */

interface PlaylistItem {
  id: string;
  url: string;
  title: string;
  addedAt: number;
}

const DEFAULT_PLAYLIST: PlaylistItem[] = [
  {
    id: "-FlxM_0S2lA",
    url: "https://www.youtube.com/watch?v=-FlxM_0S2lA",
    title: "Best of lofi 2018 \u{1F3B6} beats to chill/study to",
    addedAt: Date.now(),
  },
];

const extractYouTubeId = (input: string): string | null => {
  if (!input) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;

  const match = input.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/
  );

  return match?.[1] ?? null;
};

const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** Itens que não são do YouTube usam a própria URL como identidade. */
const isYouTubeItem = (item: PlaylistItem) => /^[a-zA-Z0-9_-]{11}$/.test(item.id);

const siteLabel = (url: string) => {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname === "/" ? "" : parsed.pathname}`.slice(0, 70);
  } catch {
    return url.slice(0, 70);
  }
};

const faviconUrl = (url: string) => {
  try {
    return `${new URL(url).origin}/favicon.ico`;
  } catch {
    return "";
  }
};

/** Playlist temporária do YouTube: toca a fila inteira em sequência. */
const watchAllUrl = (ids: string[]) =>
  `https://www.youtube.com/watch_videos?video_ids=${ids.join(",")}`;

const thumbnailUrl = (item: PlaylistItem) =>
  isYouTubeItem(item)
    ? `https://i.ytimg.com/vi/${item.id}/mqdefault.jpg`
    : faviconUrl(item.url);

export function YouTubePlayer() {
  const { t } = useT();
  const [playlist, setPlaylist] = useLocalStorage<PlaylistItem[]>(
    "youtube-playlist",
    DEFAULT_PLAYLIST
  );
  const [currentId, setCurrentId] = useLocalStorage<string | null>(
    "youtube-current-id",
    null
  );
  const [newUrl, setNewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [hasAccess, setHasAccess] = useState(true);

  /**
   * O Chrome pode reter o acesso ao site ("Site access" na página da
   * extensão). Sem ele o botão de fixar nunca aparece na janela do player,
   * então é melhor avisar e oferecer o pedido do que falhar calado.
   */
  useEffect(() => {
    if (!isExtension) return;

    const sync = () => void hasYouTubeAccess().then(setHasAccess);

    sync();

    // o @types/chrome desta versão não expõe removeListener nesses eventos
    type PermissionEvent = {
      addListener: (callback: () => void) => void;
      removeListener: (callback: () => void) => void;
    };

    const onAdded = chrome.permissions.onAdded as unknown as PermissionEvent;
    const onRemoved = chrome.permissions.onRemoved as unknown as PermissionEvent;

    onAdded.addListener(sync);
    onRemoved.addListener(sync);

    return () => {
      onAdded.removeListener(sync);
      onRemoved.removeListener(sync);
    };
  }, []);

  const open = useCallback((url: string) => {
    if (isExtension) {
      void openYouTubeWindow(url);
      return;
    }

    // fora da extensão (npm run dev) não há service worker para abrir a janela
    window.open(url, "_blank", "noopener");
  }, []);

  const handlePlay = useCallback(
    (item: PlaylistItem) => {
      setCurrentId(item.id);

      const url = isYouTubeItem(item) ? watchUrl(item.id) : item.url;

      // abre primeiro: o acesso ao site é só para injetar a barra de fixar, e
      // esperar pelo diálogo de permissão atrasaria (ou impediria) o play
      open(url);

      if (isExtension && !isYouTubeItem(item)) void ensureSiteAccess(url);
    },
    [open, setCurrentId]
  );

  /**
   * Toca e já deixa o player flutuando acima de tudo. O executeScript sai
   * daqui (e não do service worker) porque o Chrome exige ativação do
   * usuário, que só existe dentro do handler do clique.
   */
  const handlePictureInPicture = useCallback(
    async (item?: PlaylistItem) => {
      if (item) {
        setCurrentId(item.id);

        const url = isYouTubeItem(item) ? watchUrl(item.id) : item.url;
        await openYouTubeWindow(url);

        if (!isYouTubeItem(item)) void ensureSiteAccess(url);
      }

      const result = await popOutPlayer();

      if (result === "no-permission") {
        toast.error(t("player.pinNoPermission"), {
          description: t("player.pinNoPermissionHint"),
        });
      } else if (result === "no-window") {
        toast(t("player.pinNoWindow"), {
          description: t("player.pinNoWindowHint"),
        });
      } else if (result === "not-ready") {
        toast(t("player.pinNotReady"), {
          description: t("player.pinNotReadyHint"),
        });
      } else if (result === "failed") {
        toast.error(t("player.pinFailed"), {
          // mostrar o erro do Chrome evita adivinhação quando falha
          description: lastPopOutError
            ? t("player.pinFailedReason", { error: lastPopOutError })
            : t("player.pinFailedHint"),
        });
      }
    },
    [setCurrentId]
  );

  const youtubeItems = playlist.filter(isYouTubeItem);

  const handlePlayAll = useCallback(() => {
    if (youtubeItems.length < 2) return;
    setCurrentId(youtubeItems[0].id);
    open(watchAllUrl(youtubeItems.map((item) => item.id)));
  }, [open, youtubeItems, setCurrentId]);

  const handleAdd = useCallback(() => {
    const entrada = newUrl.trim();
    const id = extractYouTubeId(entrada);

    // qualquer link https entra; só o YouTube ganha título e miniatura
    if (!id) {
      let url: URL;

      try {
        url = new URL(entrada);
      } catch {
        toast.error(t("player.invalidUrl"), {
          description: t("player.invalidUrlHint"),
        });
        return;
      }

      if (url.protocol !== "https:") {
        toast.error(t("player.httpsOnly"), {
          description: t("player.httpsOnlyHint"),
        });
        return;
      }

      if (playlist.some((item) => item.url === url.toString())) {
        toast(t("player.alreadyAdded"));
        setNewUrl("");
        return;
      }

      setPlaylist((prev) => [
        ...prev,
        {
          id: url.toString(),
          url: url.toString(),
          title: siteLabel(url.toString()),
          addedAt: Date.now(),
        },
      ]);
      setNewUrl("");
      toast.success(t("player.linkAdded"));
      return;
    }

    if (playlist.some((item) => item.id === id)) {
      toast(t("player.alreadyAdded"), {
        description: t("player.alreadyAddedHint"),
      });
      setNewUrl("");
      return;
    }

    setLoading(true);

    fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`
    )
      .then((response) => {
        if (!response.ok) throw new Error(t("player.videoNotFound"));
        return response.json();
      })
      .then((data: { title: string }) => {
        setPlaylist((prev) => [
          ...prev,
          { id, url: watchUrl(id), title: data.title, addedAt: Date.now() },
        ]);
        setNewUrl("");
        toast.success(t("player.videoAdded"));
      })
      .catch((error: Error) => {
        // sem título não é motivo para perder o vídeo: entra com o id mesmo
        setPlaylist((prev) => [
          ...prev,
          { id, url: watchUrl(id), title: id, addedAt: Date.now() },
        ]);
        setNewUrl("");
        toast(t("player.videoAddedNoTitle"), { description: error.message });
      })
      .finally(() => setLoading(false));
  }, [newUrl, playlist, setPlaylist]);

  const handleRemove = useCallback(
    (id: string) => {
      setPlaylist((prev) => prev.filter((item) => item.id !== id));
      if (currentId === id) setCurrentId(null);
    },
    [currentId, setCurrentId, setPlaylist]
  );

  const startEditing = useCallback((item: PlaylistItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
  }, []);

  const saveEditing = useCallback(() => {
    if (!editingId) return;

    setPlaylist((prev) =>
      prev.map((item) =>
        item.id === editingId
          ? { ...item, title: editTitle.trim() || item.title }
          : item
      )
    );
    setEditingId(null);
  }, [editingId, editTitle, setPlaylist]);

  return (
    <TooltipProvider>
      <Card className="flex h-full w-full flex-col border-0 bg-background/90 backdrop-blur-xs">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <PlayCircle className="h-4 w-4" />
            {t("player.title")}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {t("player.description")}
          </p>
        </CardHeader>

        <CardContent className="flex min-h-0 flex-1 flex-col gap-3 pb-4">
          {!hasAccess && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-xs leading-relaxed">
                  {t("player.accessTitle")}
                </p>
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    void requestYouTubeAccess().then((granted) => {
                      if (granted) {
                        toast.success(t("player.accessGranted"), {
                          description: t("player.accessGrantedHint"),
                        });
                        return;
                      }

                      // o Chrome nem sempre abre o diálogo para permissões
                      // retidas; nesse caso só o caminho manual resolve
                      toast(t("player.accessFallback"), {
                        description: t("player.accessFallbackHint"),
                        duration: 8000,
                      });
                    });
                  }}
                >
                  {t("player.accessButton")}
                </Button>
                <p className="text-[10px] leading-relaxed text-muted-foreground">
                  {t("player.accessManual")}
                </p>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <Input
              value={newUrl}
              placeholder={t("player.placeholder")}
              onChange={(event) => setNewUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !loading) handleAdd();
              }}
            />
            <Button
              onClick={handleAdd}
              disabled={loading || !newUrl.trim()}
              size="icon"
              aria-label={t("player.addVideo")}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {youtubeItems.length > 1 && (
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={handlePlayAll}
            >
              <Play className="mr-2 h-3.5 w-3.5" />
              {t("player.playAll", { count: youtubeItems.length })}
            </Button>
          )}

          <Separator />

          {playlist.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
              <ListVideo className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {t("player.empty")}
              </p>
            </div>
          ) : (
            <ScrollArea className="-mx-2 min-h-0 flex-1 px-2">
              <ul className="space-y-1.5">
                {playlist.map((item) => {
                  const isCurrent = currentId === item.id;

                  return (
                    <li
                      key={item.id}
                      className={cn(
                        "group flex items-center gap-3 rounded-lg p-2 transition-colors",
                        isCurrent ? "bg-accent/60" : "hover:bg-accent/30"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handlePlay(item)}
                        className="relative shrink-0 overflow-hidden rounded-md"
                        aria-label={t("player.play", { title: item.title })}
                      >
                        <img
                          src={thumbnailUrl(item)}
                          alt=""
                          width={88}
                          height={50}
                          loading="lazy"
                          className="h-[50px] w-[88px] bg-muted object-cover"
                          onError={(event) => {
                            // vídeo sem miniatura (removido, privado ou live
                            // encerrada): some com a imagem quebrada
                            event.currentTarget.style.visibility = "hidden";
                          }}
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                          <Play className="h-5 w-5 fill-white text-white" />
                        </span>
                      </button>

                      {editingId === item.id ? (
                        <div className="flex min-w-0 flex-1 items-center gap-1">
                          <Input
                            value={editTitle}
                            autoFocus
                            className="h-8 text-xs"
                            onChange={(event) =>
                              setEditTitle(event.target.value)
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") saveEditing();
                              if (event.key === "Escape") setEditingId(null);
                            }}
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={saveEditing}
                            aria-label={t("common.save")}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => setEditingId(null)}
                            aria-label={t("common.cancel")}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePlay(item)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="line-clamp-2 text-xs font-medium">
                              {item.title}
                            </span>
                            {isCurrent && (
                              <span className="block text-[10px] text-muted-foreground">
                                {t("player.openedInWindow")}
                              </span>
                            )}
                          </button>

                          <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  onClick={() => {
                                    void handlePictureInPicture(item);
                                  }}
                                  aria-label={t("player.playFloating")}
                                >
                                  <Pin className="h-3.5 w-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t("player.playFloatingTooltip")}
                              </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  onClick={() => startEditing(item)}
                                  aria-label={t("common.rename")}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>{t("common.rename")}</TooltipContent>
                            </Tooltip>

                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  onClick={() => handleRemove(item.id)}
                                  aria-label={t("common.remove")}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>{t("common.remove")}</TooltipContent>
                            </Tooltip>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          )}

        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
