<div align="center">

<img src="public/icons/icon-128.png" width="104" alt="Ristretto" />

# ☕ Ristretto

**Absolute focus.** A whole productivity suite living inside your browser.

Pomodoro, tasks, kanban, habits, notes, a sketch board and a mini player —
all offline, no account, nothing ever leaving your machine.

<img src="docs/screenshots/01-workspace.webp" alt="The Ristretto workspace on a new tab: wallpaper, clock and dock" width="860" />

</div>

---

## ✨ What's inside

| | App | What it does |
|:--:|---|---|
| ⏱️ | **Focus Timer** | Pomodoro with cycles, custom timers and an alarm that fires even with every window closed |
| ✅ | **Tasks** | A to-do list with sorting |
| 📋 | **Kanban** | Drag-and-drop board |
| 🔥 | **Habits** | Streaks, custom frequency and a daily reminder |
| 📝 | **Notes** | Rich text editor |
| 🎨 | **Draw** | A sketch board — and the same editor on top of *any* website |
| 📺 | **Mini Player** | Your video links, each in its own window, with 📌 to float it |

<div align="center">
  <img src="docs/screenshots/02-apps.webp" alt="Focus Timer, Kanban, Notes and Habits open side by side in the workspace" width="860" />
</div>

## 🎯 Two ways to use it

**🪟 Icon panel** — click the toolbar icon. Every app opens in its **own browser
window**, with no tab bar, and stays open while you browse. Each window
remembers where and how big you left it.

**🖥️ New tab workspace** — the full desktop: wallpaper, dock, menu bar and
draggable windows. It's also your new tab page.

Both share the same data, so your tasks and notes are the same in either one.

> 📌 **Pin any app** and it jumps into a floating window that stays **always on
> top** — perfect for keeping the timer in sight while you work on something
> else.

<div align="center">
  <img src="docs/screenshots/05-pip.webp" alt="A YouTube video pinned in a floating window on top of a web page" width="860" />
</div>

## 🎨 Draw over any page

Hit `Alt+Shift+D` on any website and a drawing layer lights up on top of it.
Rectangle, diamond, ellipse, arrow, line, pencil, text and eraser — with the
hand-drawn look of [roughjs](https://roughjs.com) and
[perfect-freehand](https://github.com/steveruizok/perfect-freehand).

- 📜 Drawings are **anchored to the document**, so scrolling carries your notes
  along with the paragraph they belong to
- 👁️ The eye button lets clicks pass through to the site underneath
- 💾 Save the visible area as a PNG, annotations included
- 🔄 Your scene survives a reload — it's kept per address while the browser is open

<div align="center">
  <img src="docs/screenshots/03-draw.webp" alt="The drawing toolbar annotating a web page with shapes and freehand marks" width="860" />
</div>

## 🧊 Floating dock

An app bar **overlaid on the pages you visit** — horizontal top or bottom,
vertical left or right, and draggable by the **⠿** handle to any corner.

Icons behave like a taskbar: first click opens, next minimizes, next brings it
back. Right-click gives you a menu, just like a desktop dock.

It's **off by default** — turning it on asks for site access, because the dock
is drawn inside each page.

<div align="center">
  <img src="docs/screenshots/04-dock.webp" alt="The floating dock sitting at the bottom of a web page" width="860" />
</div>

## 🔒 Privacy

**Nothing leaves your machine.** There is no server — not even one of ours.
Tasks, notes, habits and settings all live in your browser's `localStorage`.

No site is granted access at install time. Access is requested only when it
actually buys you something: YouTube when you use the Mini Player, and other
sites when you turn the floating dock on.

| Permission | Why |
|---|---|
| `activeTab` | Draw on the current tab, with no permanent access to anything |
| `storage` | Mirror preferences and habits to the service worker |
| `alarms` | Pomodoro phases and habit reminders |
| `notifications` | Tell you when a phase ends |
| `offscreen` | Play the alarm with no window open |
| `scripting` | Inject the picture-in-picture, the dock and the drawing layer |

## 🌍 Languages

English, Português (Brasil) and Español. It follows your browser's language and
can be switched in **Settings → Appearance → Language** — the change applies
instantly, across every open window.

---

<div align="center">

**MIT** · Made for people who just want to focus ☕

</div>
