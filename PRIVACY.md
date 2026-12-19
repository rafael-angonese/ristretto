# Privacy Policy

**Ristretto** (Chrome extension)

Last updated: December 19, 2026

## The short version

Ristretto has no backend. There is no server behind it, not even one of ours, so
there is nowhere for your data to be sent. Your tasks, notes, habits, kanban
cards, video links and settings are written to your browser's own storage, on
your machine, and stay there.

We do not collect, receive, sell, share or transfer any personal data. There is
no account, no sign-in, no analytics, no telemetry, no crash reporting and no
advertising.

Two features do load content hosted by third parties. Those requests are
described below, in full.

## What Ristretto stores, and where

| What | Where it lives | When it goes away |
|---|---|---|
| Tasks, kanban cards, habits, notes, video links, wallpaper choice, appearance and other settings | `localStorage`, under the extension's own origin | when you uninstall Ristretto or clear its data |
| Interface language, Pomodoro state, habit reminder schedule, floating dock on or off | `chrome.storage.local` | when you uninstall Ristretto |
| Drawing scenes, kept per page address; window and screen metrics | `chrome.storage.session` | when you close the browser |

The service worker mirror in `chrome.storage.local` exists because the worker has
no access to `localStorage` and still has to fire your Pomodoro and your habit
reminders while every window is closed.

None of this is uploaded anywhere. Uninstalling Ristretto removes all of it, and
there is nothing to remove anywhere else, because there is nowhere else.

## Requests your browser makes to third parties

Ristretto never sends your content, an identifier or any usage data to anyone.
But two features display content that is hosted elsewhere, and loading it is an
ordinary web request. The host on the other end sees what any website visit
reveals: your IP address and standard browser headers.

| Feature | What is requested | When |
|---|---|---|
| Image and GIF wallpapers | The image file, from `www.ghibli.jp`, `media.giphy.com`, `img.buzzfeed.com`, `i.pinimg.com` or `i.imgur.com` | Only while one of those wallpapers is the one you picked |
| Mini Player, adding a video | `https://www.youtube.com/oembed`, to read the title of the video | Only when you paste a link and add it |
| Mini Player, watching a video | The YouTube page itself | Only while you are watching |

Gradient wallpapers are generated locally and request nothing. If you would
rather Ristretto make no outside requests at all, pick a gradient wallpaper and
do not use the Mini Player.

Watching a video on YouTube is a normal visit to YouTube and is governed by
[Google's Privacy Policy](https://policies.google.com/privacy). Ristretto sends
nothing to YouTube beyond the link you chose to open.

## Permissions, and why each one exists

| Permission | Why Ristretto asks for it |
|---|---|
| `activeTab` | Mount the drawing layer on the tab you are looking at, when you ask for it. It is what lets Draw work anywhere without permanent access to every site. |
| `storage` | Keep the settings and timer state the service worker needs while no window is open, and the per-page drawing scenes for the session. |
| `alarms` | Fire the end of a Pomodoro phase and your habit reminders at the right moment, even with every window closed and the worker asleep. |
| `notifications` | Tell you a focus block or break has ended, and deliver the habit reminders you configured. |
| `offscreen` | Play the alarm sound. A service worker cannot play audio, so an offscreen document plays it and closes. |
| `scripting` | Inject the drawing layer, the floating dock on sites you allowed, and the pin button used to send a YouTube video to picture-in-picture. |

## Site access

No website is granted access when you install Ristretto. Access is requested
only when a feature actually needs it, and only after you turn that feature on:

- **YouTube**, the first time you use the Mini Player, so the pin button can be
  placed inside the player.
- **Other sites**, only if you enable the floating dock, because the dock is
  drawn inside each page you visit. It is off by default.
- **The current tab**, temporarily, each time you open the drawing layer. This
  one comes from `activeTab` and grants nothing permanent.

You can review or revoke any of it at `chrome://extensions`, under Ristretto,
in "Site access".

Scripts injected by Ristretto draw Ristretto's own interface on top of the page.
They do not read, store or transmit the content of the pages you visit.

## Children

Ristretto is not directed to children and does not knowingly handle data from
them. It handles no personal data from anyone.

## Changes to this policy

If this policy changes, the updated version is published in this file and the
date at the top is updated.

## Contact

Questions, or something here that does not match what you observe? Open an issue
at [github.com/rafael-angonese/ristretto](https://github.com/rafael-angonese/ristretto/issues).
