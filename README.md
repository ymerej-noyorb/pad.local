<div align="center">

<img src="docs/logo.png" alt="" width="96" />

# pad.local

**Choose a folder. Your editor, coding agent, dev server and page open side by side.**

[Download](#download) · [Website](https://padlocal.vercel.app) · [How it works](docs/how-it-works.md) · [Contributing](CONTRIBUTING.md)

[![CI](https://github.com/ymerej-noyorb/pad.local/actions/workflows/ci.yml/badge.svg)](https://github.com/ymerej-noyorb/pad.local/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

</div>

![A project opens in pad.local, then a coding agent changes the page, which updates next to it](docs/demo.gif)

pad.local is a desktop app that puts your development tools on an [Excalidraw](https://github.com/excalidraw/excalidraw) canvas. It runs on your machine: no account, no cloud, no database.

## What you can do

- **Open a project in one go.** pad.local starts the editor, the agent and the `dev` or `start` script of your `package.json`, then shows the page. You see what will run before anything starts.
- **Use your own editor.** VS Code, Cursor, Windsurf or VSCodium, right on the canvas.
- **Use your own agent.** Claude Code, GitHub Copilot, Codex, Cursor CLI, Antigravity, OpenCode, Pi, Mistral Vibe or Grok, with your own account.
- **Check the page at any size.** The browser panel has device presets, touch simulation and DevTools.
- **Keep AI chats close.** Claude, ChatGPT, Gemini, Copilot, DeepSeek, Perplexity and Mistral open next to your code.
- **Draw around it all.** Move, resize and annotate the panels, with one canvas per workspace.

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
- **Only `package.json` projects get a server automatically.** For the others, start it in a terminal panel.

## Run from source

You need [Node.js](https://nodejs.org) 22.12 or later.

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
