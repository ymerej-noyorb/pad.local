![pad.local logo](docs/logo.png)

# pad.local

[![Node.js 22.12+](https://img.shields.io/badge/node-22.12%2B-brightgreen)](https://nodejs.org)
[![Electron](https://img.shields.io/badge/built%20with-Electron-47848F)](https://www.electronjs.org)
[![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)](https://github.com/ymerej-noyorb/pad.local)
[![CI](https://github.com/ymerej-noyorb/pad.local/actions/workflows/ci.yml/badge.svg)](https://github.com/ymerej-noyorb/pad.local/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Website](https://img.shields.io/badge/website-padlocal.vercel.app-blueviolet)](https://padlocal.vercel.app)

> Your local-first dev workspace. Build once, everything you need, zero infrastructure cost.

pad.local is a desktop app inspired by [pad.ws](https://github.com/coderamp-labs/pad.ws), stripped down to its essence: a whiteboard, a code editor, a terminal, your coding agents, an AI panel, and a browser — all in one window, running entirely on your machine.

Open source. No cloud. No auth. No database.

---

## 🧩 What's inside

| Panel          | Tech                                                                                                            |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| 🎨 Whiteboard  | Excalidraw — the canvas everything lives in                                                                     |
| 💻 Code editor | VS Code, Cursor, Windsurf, or VSCodium (`serve-web`) — your extensions, your settings                           |
| 🖥️ Terminal    | xterm.js + node-pty                                                                                             |
| 🦾 Agent       | Claude Code, GitHub Copilot, Codex, Cursor CLI, Antigravity, OpenCode, Pi, Mistral Vibe, or Grok, in a terminal |
| 🤖 AI          | Claude, ChatGPT, Gemini, Copilot, DeepSeek, Perplexity, Mistral                                                 |
| 🌐 Browser     | Embedded webview with address bar, device presets (Firefox list + custom sizes), touch simulation, and DevTools |

All panels live as nodes inside the Excalidraw canvas — drag them anywhere, resize them, draw around them. Any panel can go fullscreen with F11 (Windows / Linux) or Ctrl+Cmd+F (macOS) — Escape to exit.

You can organize your work across multiple **workspaces** — independent canvases, each with its own layout of panels. Switch, create, rename, or delete workspaces from the toolbar. **Open project** (the rocket icon) sets one up in one go: choose a folder, and your editor, your agent, the development server, and the page it serves open side by side. You can also give any workspace a **folder**: its new terminals, agents, and editors open there.

![pad.local screenshot](docs/screenshot.png)

---

## 📦 Download

Pre-built binaries for macOS, Windows, and Linux are available on the [releases page](https://github.com/ymerej-noyorb/pad.local/releases/latest).

> **macOS:** the pre-built app only supports Apple Silicon (M1 and later).

### Updating

pad.local tells you at startup when a new version is available. Download it from the releases page, close pad.local, then:

- **Windows (installer)** → run `padlocal-setup.exe` over the current version, without uninstalling it first
- **Windows (portable zip)** → extract the new version to a new folder, then copy the `padlocal-data` folder from the old one into it
- **macOS** → open `padlocal.dmg` and replace the app in _Applications_
- **Linux (`.deb`)** → install the new package over the current one
- **Linux (AppImage)** → replace the old file

Your canvases and logins are kept.

---

## 🚀 Getting started

### Prerequisites

**Node.js 22.12+** (24 LTS recommended) and at least one of **VS Code**, **Cursor**, **Windsurf**, or **VSCodium** in your `PATH`.

Install Node.js via [nvm](https://github.com/nvm-sh/nvm) (macOS/Linux) or [nvm-windows](https://github.com/coreybutler/nvm-windows/releases) (Windows), or download from [nodejs.org](https://nodejs.org).

> **macOS:** version 13 or later is required.

> **Windows:** install Node.js in native Windows, not inside WSL. WSL is not supported.

### Run

```bash
git clone https://github.com/ymerej-noyorb/pad.local
cd pad.local
npm install
npm run dev
```

---

## 🛠️ Stack

- **[Electron](https://www.electronjs.org/)** — Desktop shell
- **[React](https://react.dev/) + TypeScript** — UI
- **[electron-vite](https://electron-vite.org/)** — Build tooling
- **[Excalidraw](https://github.com/excalidraw/excalidraw)** — Fullscreen canvas
- **[VS Code](https://code.visualstudio.com/)** (or Cursor, Windsurf, VSCodium) — Editor, served via `serve-web`
- **[xterm.js](https://xtermjs.org/) + [node-pty](https://github.com/microsoft/node-pty)** — Terminal

---

## ⚙️ How it works

When you launch pad.local, Electron loads Excalidraw fullscreen. From there:

- **Open project** → choose a folder, then what to open → pad.local creates a workspace with the panels already in place; if the folder's `package.json` has a `dev` or `start` script, it runs in a terminal (with npm, pnpm, yarn, or bun, depending on the lock file) and a browser node opens the address it prints; otherwise you get a plain terminal
- **Workspaces** → the folders icon in the toolbar opens the workspace switcher; each workspace is an independent canvas with its own layout of panels; create, rename, delete, or switch workspaces instantly — terminal sessions and editor servers survive the switch
- **New editor** → a picker lists the VS Code forks detected on your machine (VS Code, Cursor, Windsurf, VSCodium) → selecting one spawns its `serve-web` server on demand and embeds it as a canvas node
- **New terminal** → a picker lists the shells detected on your OS, then the coding agents installed on your machine → selecting one spawns a PTY and embeds it as a canvas node; an agent starts in the workspace folder (pad.local asks for one the first time) and uses your own account and settings
- **New browser** → type a URL and hit Enter to open it in a browser node, or pick an AI provider to open its web interface, authenticated via your own session (no API key needed); in a browser node, pick a device from the preset dropdown (full Firefox device list + custom sizes) to resize the node instantly; enable touch simulation for phone/tablet presets to test touch interactions; open the embedded DevTools to inspect the page

Each Editor node runs an independent server on its own port. Multiple editors, terminals, AI panels, and browser nodes of different types can coexist on the same canvas. Each AI provider keeps its own isolated session — you stay logged in across restarts.

pad.local itself runs locally and has no server of its own. The AI and Browser panels connect to the sites you open in them, and the installed app asks GitHub at startup whether a newer version exists.

---

## 💾 Persistence

- Workspace list and active workspace → `workspaces.json` in Electron's userData folder (next to the app, in `padlocal-data`, for the portable Windows zip)
- Each workspace canvas (elements, positions, zoom level) → `scene-{workspaceId}.json` — one file per workspace
- Workspace folder → restored on next launch; choosing another one also resets the last folder opened in its editors
- Development server of a project → started again on next launch, and its browser node follows it if the port changed
- Agent → started again on next launch, in a new session
- Terminal working directory → restored on next launch (zsh and fish only via OSC 7)
- Editor last opened folder/workspace → restored on next launch
- AI sessions → persistent per provider (you stay logged in across restarts)
- Browser custom device sizes → persisted in localStorage (available across restarts)
- Editor / terminal → your actual filesystem, no abstraction

---

## 🎯 Design principles

- **Local first** — the canvas and terminal work offline
- **Zero infra** — no server, no database, no auth
- **Your editor, your rules** — your extensions, your keybindings, your themes — pad.local embeds the editor you already use, unchanged

---

## ⚠️ Known limitations

- **WSL not supported** — VS Code's CLI in WSL is a remote wrapper that does not expose `serve-web`.
- **Supported editors: VS Code forks only** — The Editor panel works by embedding a local HTTP server (`serve-web`) in a webview. Only VS Code, Cursor, Windsurf, and VSCodium support this. JetBrains IDEs and Zed have no equivalent; terminal-based editors (Neovim, Vim, Helix…) work via the Terminal panel instead.
- **VS Code 1.119.x and 1.120.x break serve-web** — A regression in those versions prevents the extension host from connecting, causing an endless "Time limit reached" error. Use **VS Code ≤ 1.118.x or ≥ 1.121.0**.
- **Security warnings on first launch** — The distributed binaries are not code-signed. On Windows, SmartScreen will warn you ("Windows protected your PC") — click _More info → Run anyway_ to proceed. On macOS, Gatekeeper will block the app on first open — go to _System Settings → Privacy & Security_ and click _Open Anyway_. This is expected for an unsigned open-source app.

---

## 🤝 Contributing

PRs are welcome. For significant changes, [open an issue](https://github.com/ymerej-noyorb/pad.local/issues) first to discuss what you'd like to change. See [CONTRIBUTING.md](CONTRIBUTING.md) for details.

---

## 💡 Inspired by

[pad.ws](https://github.com/coderamp-labs/pad.ws) — the original inspiration. pad.local is a local-only reimagining with an added AI panel.

[ai-assistant-electron](https://github.com/Andaroth/ai-assistant-electron) — inspired the isolated per-provider session approach for the AI panel.

---

## 📄 License

[MIT](LICENSE)
