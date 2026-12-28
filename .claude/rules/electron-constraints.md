---
paths:
  - "src/**"
  - "electron.vite.config.ts"
---

# Electron constraints

## Content Security Policy (CSP)

The Electron renderer process enforces a strict CSP. **Do not suggest any solution that loads resources from external URLs at runtime** — they will be silently blocked.

Concretely blocked:

- Fetching icons or assets from a CDN (e.g. `api.iconify.design`, Google Fonts, jsDelivr)
- `fetch()` / `XMLHttpRequest` to any external API from renderer code
- Dynamically injected `<script src="https://...">` or `<link href="https://...">`

This is a hard constraint, not a configuration choice. The workaround is always to bundle the asset at build time or inline it as a string/SVG.

**Real example:** Iconify was evaluated and abandoned because its runtime SVG fetching (`api.iconify.design`) is blocked by CSP. Icons are now inlined as SVG strings directly in the component files.

## Context isolation

`contextIsolation: true` is enforced for all BrowserWindows and webviews. This means:

- Renderer code has **no direct access to Node.js APIs** (`fs`, `path`, `child_process`, etc.)
- The only bridge between renderer and main process is the `window.api` object exposed via `contextBridge` in `src/preload/index.ts`
- Never suggest importing Node.js modules in renderer code — route through IPC instead

## `<webview>` vs `<iframe>`

Panels use Electron's `<webview>` tag, not standard `<iframe>`. Key differences:

- `<webview>` runs in a separate renderer process with its own session
- Events are Electron-specific: `dom-ready`, `did-navigate`, `did-navigate-in-page`, `enter-html-full-screen`, etc.
- Methods are Electron-specific: `executeJavaScript()`, `send()`, `.shadowRoot.querySelector("iframe")` for height patching
- Standard `<iframe>` sandbox attributes and `postMessage` patterns do not apply

### Future of `<webview>` (checked in December 2026)

Electron [recommends not using `<webview>`](https://www.electronjs.org/docs/latest/api/webview-tag) and [does not guarantee that it will remain available](https://www.electronjs.org/docs/latest/tutorial/web-embeds). No removal is listed in its [breaking changes](https://www.electronjs.org/docs/latest/breaking-changes): read that page before each major Electron upgrade.

**Decision: keep `<webview>` for now.** If it is removed:

- **Terminal:** an `<iframe>` works (tried on Windows), but `file://` scripts do not load in a fully sandboxed one. Adding `allow-same-origin` fixes that and lets the page reach `window.api` through its parent, so do not ship it. Serving the page from a custom protocol should keep the sandbox (not tried, needs a CSP change).
- **Editor:** an `<iframe>` should work, since the server is local and its embedding headers are already removed (not tried).
- **Browser and AI sites:** many sites refuse to load in an `<iframe>`; do not remove their protections. `WebContentsView` is the alternative, but it is drawn above the canvas and does not follow its zoom.

## Security invariants

These settings are fixed. Never suggest changing them, even as a "quick fix" for a dev issue.

| Setting            | Value                          | Why it must not change                                                                                               |
| ------------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `nodeIntegration`  | `false` (Electron default)     | Enabling it gives any loaded page direct access to Node.js — instant RCE if a webview loads external content         |
| `webSecurity`      | enabled (never set to `false`) | Disabling it bypasses the same-origin policy entirely — commonly suggested for CORS issues, catastrophic in Electron |
| `contextIsolation` | `true`                         | Already documented above — mandatory when `sandbox: false`                                                           |

**`sandbox: false`** is set in `window.ts` because the main preload uses `path` and Electron's `shell`, which sandboxed preloads cannot access. Do not enable the sandbox without first moving those uses to the main process. While it is off, `contextIsolation: true` is the only barrier between renderer code and Node.js.

**Command injection** — never put data coming from IPC or user input in an `execSync()` command string, and never use `shell: true` with it. Pass such data to `spawn()` as an argument array, after validating it.

## `partition` — session isolation

Each `<webview>` partition creates an isolated cookie/storage session:

- `"persist:browser"` — shared across all Browser nodes (intentional: one login = all nodes)
- `` `persist:ai-${providerId}` `` — one session per AI provider (logging into Claude does not affect ChatGPT)
- No partition on Editor webviews (default session, no login needed)

Never reuse a partition key across unrelated features — it merges their cookies and storage.
