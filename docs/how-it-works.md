# How pad.local works

![A project open in pad.local: editor, coding agent, development server and page, with a plan drawn next to them](screenshot.png)

pad.local is an [Electron](https://www.electronjs.org/) app. The window is an [Excalidraw](https://github.com/excalidraw/excalidraw) canvas, and each panel is an element of that canvas. Press F11 (Windows and Linux) or Ctrl+Cmd+F (macOS) to show a panel full screen, and Escape to leave.

## Toolbar

- **Open project:** choose a folder, then what to open. pad.local creates a workspace with the panels in place. The command that starts the server runs in a terminal, and a browser panel opens the address it prints. Without a command, you get a plain terminal.
- **Workspaces:** each one is a separate canvas. Terminals and editors keep running when you switch. Give a workspace a folder, and its new terminals, agents and editors open there.
- **New editor:** lists the editors found on your machine. Each panel runs its own local server (`serve-web`), on its own port.
- **New terminal:** lists your shells, then your coding agents. An agent starts in the workspace folder and uses your own account and settings.
- **New browser:** type an address, or pick an AI site. Each AI site has its own session, so you stay logged in. If a local server is stopped, the panel says so and opens the page as soon as the server answers.

### Server command

pad.local suggests a command from the files at the root of the project. You can change it, and yours is suggested again the next time you open that folder.

| Project        | Found with                                | Command                                                     |
| -------------- | ----------------------------------------- | ----------------------------------------------------------- |
| Django         | `manage.py`                               | `manage.py runserver`, with the Python of `.venv` or `venv` |
| Laravel        | `artisan`                                 | `php artisan serve`                                         |
| Node.js        | `dev` or `start` script in `package.json` | `run dev` or `run start`, with npm, pnpm, yarn or bun       |
| Go             | `go.mod` and `main.go`                    | `go run .`                                                  |
| Rust           | `Cargo.toml` and `src/main.rs`            | `cargo run`                                                 |
| Docker Compose | `compose.yaml` or `docker-compose.yml`    | `docker compose up`                                         |

If another project is already running in pad.local, the new server gets a free port through the `PORT` variable. If a tool ignores it and uses the same port, the browser panel tells you instead of opening the wrong project.

Importing a backup leaves out the commands you typed, because they run as soon as a workspace opens.

## What is saved

Everything is saved in the Electron user data folder, or in `padlocal-data` next to the app for the portable Windows version.

| What                         | After a restart                                                     |
| ---------------------------- | ------------------------------------------------------------------- |
| Workspaces and their folders | Restored from `workspaces.json`                                     |
| Canvas of each workspace     | Restored from `scene-{workspaceId}.json`                            |
| Development server           | Started again; its browser panel follows it if the port changed     |
| Agent                        | Started again, in a new session                                     |
| Terminal                     | Reopened in its last folder (zsh and fish: only if they send OSC 7) |
| Editor                       | Reopened on its last folder                                         |
| AI sites                     | Still logged in                                                     |
| Custom browser panel sizes   | Restored                                                            |

Your code stays in its own folder: pad.local does not copy it.

## Network

pad.local has no server of its own, and the canvas and the terminal work offline. Browser panels connect to the sites you open, agents connect to their provider, and the installed app asks GitHub at startup whether a newer version exists.

## Updating

Download the new version from the [releases page](https://github.com/ymerej-noyorb/pad.local/releases/latest) and close pad.local. Your canvases and logins are kept.

- **Windows installer:** run `padlocal-setup.exe` over the current version, without uninstalling it first.
- **Windows portable zip:** extract the new version to a new folder, then copy the `padlocal-data` folder from the old one into it.
- **macOS:** open `padlocal.dmg` and replace the app in _Applications_.
- **Linux `.deb`:** install the new package over the current one.
- **Linux AppImage:** replace the old file.

## Built with

[Electron](https://www.electronjs.org/), [React](https://react.dev/), [electron-vite](https://electron-vite.org/), [Excalidraw](https://github.com/excalidraw/excalidraw), [xterm.js](https://xtermjs.org/) and [node-pty](https://github.com/microsoft/node-pty).
