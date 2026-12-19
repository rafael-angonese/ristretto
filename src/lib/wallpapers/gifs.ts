/**
 * Loops de anime que vieram da lofi-tab — a lista original dela, menos os
 * links que morreram, os quadros que não são do Ghibli e os do Tumblr, que
 * derruba a conexão em qualquer hotlink (com ou sem referrer).
 *
 * Diferente de `images.ts`, aqui a procedência é o host que hospeda o GIF, não
 * um acervo oficial: o filme só aparece quando o quadro não deixa dúvida — nos
 * outros o rodapé mostra só a fonte e o crédito ao estúdio. Os de GIPHY usam a
 * URL canônica (`media.giphy.com/media/<id>/giphy.gif`) porque a forma com
 * `?cid=` que a lofi-tab guardava expira.
 */

import type { RemoteWallpaperSeed } from "./types";

export const GHIBLI_GIFS: RemoteWallpaperSeed[] = [
  {
    id: "gif-01",
    url: "https://i.pinimg.com/originals/62/d4/fd/62d4fd63e91a15d0ed51a8ee870c9081.gif",
    source: "https://i.pinimg.com/originals/62/d4/fd/62d4fd63e91a15d0ed51a8ee870c9081.gif",
  },
  {
    id: "gif-02",
    title: "Spirited Away",
    year: 2001,
    url: "https://i.pinimg.com/originals/94/a0/01/94a001f8ac09e21c574a3632b99dd02b.gif",
    source: "https://i.pinimg.com/originals/94/a0/01/94a001f8ac09e21c574a3632b99dd02b.gif",
  },
  {
    id: "gif-03",
    title: "Spirited Away",
    year: 2001,
    url: "https://media.giphy.com/media/9TYOxSLqBIrK0/giphy.gif",
    source: "https://giphy.com/gifs/9TYOxSLqBIrK0",
  },
  {
    id: "gif-04",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/10/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-30379-1503413975-9.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/10/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-30379-1503413975-9.gif",
  },
  {
    id: "gif-05",
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-10440-1503418908-11.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-10440-1503418908-11.gif",
  },
  {
    id: "gif-06",
    title: "Kiki's Delivery Service",
    year: 1989,
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/10/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-30393-1503413986-1.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/10/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-30393-1503413986-1.gif",
  },
  {
    id: "gif-07",
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/10/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-30403-1503413959-17.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/10/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-30403-1503413959-17.gif",
  },
  {
    id: "gif-08",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/11/asset/buzzfeed-prod-fastlane-02/anigif_sub-buzz-9113-1503414023-3.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/11/asset/buzzfeed-prod-fastlane-02/anigif_sub-buzz-9113-1503414023-3.gif",
  },
  {
    id: "gif-09",
    title: "Spirited Away",
    year: 2001,
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-03/anigif_sub-buzz-27412-1503418944-1.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-03/anigif_sub-buzz-27412-1503418944-1.gif",
  },
  {
    id: "gif-10",
    title: "Kiki's Delivery Service",
    year: 1989,
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-10446-1503418963-20.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-01/anigif_sub-buzz-10446-1503418963-20.gif",
  },
  {
    id: "gif-11",
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-03/anigif_sub-buzz-27085-1503419091-6.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-03/anigif_sub-buzz-27085-1503419091-6.gif",
  },
  {
    id: "gif-12",
    url: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-02/anigif_sub-buzz-21669-1503419168-14.gif",
    source: "https://img.buzzfeed.com/buzzfeed-static/static/2017-08/22/12/asset/buzzfeed-prod-fastlane-02/anigif_sub-buzz-21669-1503419168-14.gif",
  },
  {
    id: "gif-17",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://media.giphy.com/media/11D0XkJInM2ssU/giphy.gif",
    source: "https://giphy.com/gifs/11D0XkJInM2ssU",
  },
  {
    id: "gif-23",
    url: "https://i.imgur.com/PWb8N.gif",
    source: "https://i.imgur.com/PWb8N.gif",
  },
  {
    id: "gif-26",
    title: "Kiki's Delivery Service",
    year: 1989,
    url: "https://i.pinimg.com/originals/34/14/8d/34148d4d557242bd293380aa2c687866.gif",
    source: "https://i.pinimg.com/originals/34/14/8d/34148d4d557242bd293380aa2c687866.gif",
  },
  {
    id: "gif-27",
    url: "https://i.pinimg.com/originals/e3/5e/dd/e35eddd86f26ec8cbbc9f0673f034461.gif",
    source: "https://i.pinimg.com/originals/e3/5e/dd/e35eddd86f26ec8cbbc9f0673f034461.gif",
  },
  {
    id: "gif-29",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://media.giphy.com/media/ZYZEFjLzOV3fq/giphy.gif",
    source: "https://giphy.com/gifs/ZYZEFjLzOV3fq",
  },
  {
    id: "gif-30",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://media.giphy.com/media/eHQ5BsgBIBIGI/giphy.gif",
    source: "https://giphy.com/gifs/eHQ5BsgBIBIGI",
  },
  {
    id: "gif-32",
    title: "Spirited Away",
    year: 2001,
    url: "https://media.giphy.com/media/Jbb3KS22397YQ/giphy.gif",
    source: "https://giphy.com/gifs/Jbb3KS22397YQ",
  },
  {
    id: "gif-33",
    title: "Spirited Away",
    year: 2001,
    url: "https://media.giphy.com/media/oHsKFiT28Id0I/giphy.gif",
    source: "https://giphy.com/gifs/oHsKFiT28Id0I",
  },
  {
    id: "gif-35",
    title: "Spirited Away",
    year: 2001,
    url: "https://media.giphy.com/media/7uL3gPwnUBrvq/giphy.gif",
    source: "https://giphy.com/gifs/7uL3gPwnUBrvq",
  },
  {
    id: "gif-39",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://media.giphy.com/media/J4FsxFgZgN2HS/giphy.gif",
    source: "https://giphy.com/gifs/J4FsxFgZgN2HS",
  },
  {
    id: "gif-40",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://media.giphy.com/media/KEVODnr6kaJws/giphy.gif",
    source: "https://giphy.com/gifs/KEVODnr6kaJws",
  },
  {
    id: "gif-41",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://media.giphy.com/media/3CWtVCH72Fu7u/giphy.gif",
    source: "https://giphy.com/gifs/3CWtVCH72Fu7u",
  },
  {
    id: "gif-42",
    title: "Princess Mononoke",
    year: 1997,
    url: "https://media.giphy.com/media/BsJNWf7J70RJS/giphy.gif",
    source: "https://giphy.com/gifs/BsJNWf7J70RJS",
  },
  {
    id: "gif-43",
    title: "Spirited Away",
    year: 2001,
    url: "https://media.giphy.com/media/1miiQ53ITadPAIkH7N/giphy.gif",
    source: "https://giphy.com/gifs/1miiQ53ITadPAIkH7N",
  },
  {
    id: "gif-44",
    title: "My Neighbor Totoro",
    year: 1988,
    url: "https://media.giphy.com/media/l1KVavPEqx602g1qg/giphy.gif",
    source: "https://giphy.com/gifs/l1KVavPEqx602g1qg",
  },
  {
    id: "gif-45",
    title: "Princess Mononoke",
    year: 1997,
    url: "https://media.giphy.com/media/3PziFyL8YT0QH6adLE/giphy.gif",
    source: "https://giphy.com/gifs/3PziFyL8YT0QH6adLE",
  },
  {
    id: "gif-46",
    title: "Princess Mononoke",
    year: 1997,
    url: "https://media.giphy.com/media/oVtM9jecnb1wZxhYCA/giphy.gif",
    source: "https://giphy.com/gifs/oVtM9jecnb1wZxhYCA",
  },
  {
    id: "gif-47",
    url: "https://media.giphy.com/media/a0N6ZmPmzGIPm/giphy.gif",
    source: "https://giphy.com/gifs/a0N6ZmPmzGIPm",
  },
  {
    id: "gif-48",
    url: "https://media.giphy.com/media/C8K8hfep2yis/giphy.gif",
    source: "https://giphy.com/gifs/C8K8hfep2yis",
  },
  {
    id: "gif-50",
    url: "https://media.giphy.com/media/xwmPkM9JrbLSU/giphy.gif",
    source: "https://giphy.com/gifs/xwmPkM9JrbLSU",
  },
];
