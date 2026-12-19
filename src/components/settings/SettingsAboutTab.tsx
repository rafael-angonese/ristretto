"use client";

import React from "react";
import { motion } from "framer-motion";
import { Coffee, Star, ExternalLink } from "lucide-react";
import { Github, Linkedin } from "@/components/brand/social-icons";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  RistrettoMark,
  RistrettoWordmark,
} from "@/components/brand/ristretto-logo";
import { LINKS, openExternal, storeReviewUrl } from "@/lib/links";
import { useT } from "@/lib/i18n";
import type { TranslationKey } from "@/lib/i18n";

type SupportLink = {
  key: TranslationKey;
  hintKey: TranslationKey;
  icon: React.ReactNode;
  url: string;
};

export function SettingsAboutTab() {
  const { t } = useT();

  const reviewUrl = storeReviewUrl();

  const links: SupportLink[] = [
    {
      key: "support.github",
      hintKey: "support.githubHint",
      icon: <Github className="h-5 w-5" />,
      url: LINKS.github,
    },
    {
      key: "support.linkedin",
      hintKey: "support.linkedinHint",
      icon: <Linkedin className="h-5 w-5" />,
      url: LINKS.linkedin,
    },
    {
      key: "support.coffee",
      hintKey: "support.coffeeHint",
      icon: <Coffee className="h-5 w-5" />,
      url: LINKS.coffee,
    },
    // Sem loja (dev ou web), o link de avaliação não leva a lugar nenhum.
    ...(reviewUrl
      ? [
          {
            key: "support.rate" as TranslationKey,
            hintKey: "support.rateHint" as TranslationKey,
            icon: <Star className="h-5 w-5" />,
            url: reviewUrl,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-8 pb-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-4"
      >
        <div className="flex items-center gap-3">
          <RistrettoMark className="h-10 w-10" />
          <div>
            <h2 className="text-2xl font-bold">
              <RistrettoWordmark className="h-5 w-auto" title="Ristretto" />
            </h2>
            <p className="text-sm text-muted-foreground">{t("about.slogan")}</p>
          </div>
        </div>
        <p className="text-muted-foreground leading-relaxed">
          {t("about.tagline")}
        </p>
      </motion.div>

      <Separator />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="space-y-4"
      >
        <h3 className="text-lg font-semibold">{t("support.heading")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {links.map((link, index) => (
            <motion.div
              key={link.key}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * index, duration: 0.5 }}
            >
              <Button
                variant="outline"
                onClick={() => openExternal(link.url)}
                className="h-auto w-full justify-start gap-3 p-3 text-left bg-muted/30 hover:bg-muted/50"
              >
                <span className="text-primary">{link.icon}</span>
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="font-medium">{t(link.key)}</span>
                  <span className="text-sm font-normal text-muted-foreground">
                    {t(link.hintKey)}
                  </span>
                </span>
                {/* sinaliza que o clique leva para fora da extensão */}
                <ExternalLink className="text-muted-foreground" />
              </Button>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
