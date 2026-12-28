<div align="center">

<img src="docs/logo.png" alt="" width="96" />

# pad.local

**Sketch it. Code it. Same canvas.**

[Download](#download) · [Website](https://padlocal.vercel.app) · [How it works](docs/how-it-works.md) · [Contributing](CONTRIBUTING.md)

[![CI](https://github.com/ymerej-noyorb/pad.local/actions/workflows/ci.yml/badge.svg)](https://github.com/ymerej-noyorb/pad.local/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

</div>

![A project opens in pad.local, a search box is sketched next to the page, then a coding agent adds it to the code and the page updates](docs/demo.webp)

pad.local is a desktop app that puts your editor, coding agent, terminal and browser on an infinite [Excalidraw](https://github.com/excalidraw/excalidraw) canvas. Choose a folder and the whole project opens, with room to plan, draw and take notes around it. It runs on your machine: no account, no cloud, no database.

## What you can do

- **Plan next to your code.** Draw a mockup, write notes and link them to your panels with arrows. Each workspace has its own canvas.
- **Open a project in one go.** pad.local starts the editor, the agent and your development server, then shows the page. It suggests the command for Node.js, Django, Laravel, Go, Rust and Docker Compose projects, and you can type your own. You see what will run before anything starts.
- **Use your own editor.** VS Code, Cursor, Windsurf or VSCodium, right on the canvas.
- **Use your own agent.** Claude Code, GitHub Copilot, Codex, Cursor CLI, Antigravity, OpenCode, Pi, Mistral Vibe or Grok, with your own account.
- **Check the page at any size.** The browser panel has device presets, touch simulation and DevTools.
- **Keep AI chats close.** Claude, ChatGPT, Gemini, Copilot, DeepSeek, Perplexity and Mistral open next to your code.

## Download

- **Windows:** [installer](https://github.com/ymerej-noyorb/pad.local/releases/latest/download/padlocal-setup.exe) or [portable zip](https://github.com/ymerej-noyorb/pad.local/releases/latest/download/padlocal-portable.zip)
- **macOS 13 or later, Apple Silicon only:** [disk image](https://github.com/ymerej-noyorb/pad.local/releases/latest/download/padlocal.dmg)
- **Linux:** [AppImage](https://github.com/ymerej-noyorb/pad.local/releases/latest/download/padlocal.AppImage), or the `.deb` package on the [releases page](https://github.com/ymerej-noyorb/pad.local/releases/latest)

The editor panel needs VS Code, Cursor, Windsurf or VSCodium installed. Each agent needs its own command-line tool.

**The first launch shows a security warning**, because the app is not code-signed:

- **Windows:** click _More info_, then _Run anyway_.
- **macOS:** open _System Settings → Privacy & Security_, then click _Open Anyway_.

pad.local tells you when a new version is available. See [how to update](docs/how-it-works.md#updating) without losing your canvases.

## Known limitations

- **VS Code 1.119 and 1.120 do not work** in the editor panel, because of [a VS Code bug](https://github.com/microsoft/vscode/issues/315003). Use 1.118 or earlier, or 1.121 or later.
- **JetBrains IDEs and Zed cannot be embedded:** they have no local web version. Vim, Neovim and Helix work in a terminal panel.
- **WSL is not supported.** On Windows, use tools installed in Windows itself.
- **The page opens by itself only if the server prints a `localhost` address.** Otherwise, type the address in the browser panel once.

## Run from source

You need [Node.js](https://nodejs.org) 22.19 or later.

```bash
git clone https://github.com/ymerej-noyorb/pad.local
cd pad.local
npm install
npm run dev
```

Pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). For a large change, please [open an issue](https://github.com/ymerej-noyorb/pad.local/issues) first.

## Credits

Inspired by [pad.ws](https://github.com/coderamp-labs/pad.ws). The separate session for each AI site comes from [ai-assistant-electron](https://github.com/Andaroth/ai-assistant-electron).

[MIT License](LICENSE)
