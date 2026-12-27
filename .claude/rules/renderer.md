---
paths:
  - "src/renderer/**"
---

# Renderer pitfalls

- **Panels must survive being unmounted and remounted** at any time (workspace switch, Excalidraw re-render). Keep their state in `element.customData`, updated through a callback to `App.tsx`, not in the component.
- **A new panel type must be added to `validateEmbeddable`** in `App.tsx` as well as `renderEmbeddable`, otherwise Excalidraw rejects it.
- **Every panel applies `pointerEvents: scrollLocked ? "none" : "auto"`**, otherwise it captures the mouse while the canvas is moving.
- **Every webview needs, on `dom-ready`,** `patchWebviewIframeHeight()` (its content does not fill the panel otherwise) and `FULLSCREEN_INJECT_SCRIPT`, plus `registerFullscreenListeners()`.
- **Track webview URLs with both `did-navigate` and `did-navigate-in-page`.** The second one covers single-page apps.
- **Touch simulation breaks DOM hover events across the whole window.** Detect whether the cursor is inside a panel by polling `window.api.getCursorPosition()`, as `BrowserPanel` does.
- **Fullscreen has two shortcuts:** F11, and Ctrl+Cmd+F because macOS intercepts F11.
