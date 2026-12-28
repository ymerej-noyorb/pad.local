import { BrowserWindow, shell, session } from "electron";
import { join } from "path";
import { is } from "@electron-toolkit/utils";
import icon from "../../build/icon.png?asset";
import { EDITOR_FALLBACK_PORTS, EDITOR_PORTS } from "./constants";
import { AI_PROVIDERS } from "../shared/aiProviders";

const WINDOW_WIDTH = 900;
const WINDOW_HEIGHT = 670;

// Covers every port an editor can use so VS Code fork headers are patched regardless of which
// editors the user launches.
const EDITOR_URL_PATTERNS = [...Object.values(EDITOR_PORTS), ...EDITOR_FALLBACK_PORTS].map(
  (port) => `http://localhost:${port}/*`
);

// VS Code serve-web uses the request's Accept-Language header to decide whether
// to inject an external locale NLS script (e.g. vscode-unpkg.net/nls/.../fr/).
// That external script returns a partial translation that fails VS Code's NLS
// count check, causing a hard crash. Forcing en-US makes VS Code serve only its
// built-in local NLS file, which always matches the expected count.
function forceEnglishLocale(): void {
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: EDITOR_URL_PATTERNS },
    (details, callback) => {
      const requestHeaders = { ...details.requestHeaders };
      requestHeaders["Accept-Language"] = "en-US,en;q=0.9";
      callback({ requestHeaders });
    }
  );
}

// VS Code serve-web sends X-Frame-Options: SAMEORIGIN and a frame-ancestors CSP
// directive that both prevent cross-origin embedding. We strip them so the
// webview in our renderer can display VS Code.
function allowVSCodeEmbedding(): void {
  session.defaultSession.webRequest.onHeadersReceived(
    { urls: EDITOR_URL_PATTERNS },
    (details, callback) => {
      const responseHeaders = { ...details.responseHeaders };
      delete responseHeaders["x-frame-options"];
      delete responseHeaders["X-Frame-Options"];
      delete responseHeaders["content-security-policy"];
      delete responseHeaders["Content-Security-Policy"];
      callback({ responseHeaders });
    }
  );
}

// Browser nodes all use partition="persist:browser". We strip framing headers so arbitrary
// URLs (including those that set X-Frame-Options) can be embedded in the webview.
function allowBrowserEmbedding(): void {
  const browserSession = session.fromPartition("persist:browser");
  browserSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...details.responseHeaders };
    delete responseHeaders["x-frame-options"];
    delete responseHeaders["X-Frame-Options"];
    delete responseHeaders["content-security-policy"];
    delete responseHeaders["Content-Security-Policy"];
    callback({ responseHeaders });
  });
}

// Each AI provider webview uses partition="persist:ai-<id>", so requests go through
// that partition's session — not defaultSession. We strip framing headers on each one.
function allowAiEmbedding(): void {
  for (const provider of AI_PROVIDERS) {
    const providerSession = session.fromPartition(`persist:ai-${provider.id}`);
    providerSession.webRequest.onHeadersReceived((details, callback) => {
      const responseHeaders = { ...details.responseHeaders };
      delete responseHeaders["x-frame-options"];
      delete responseHeaders["X-Frame-Options"];
      delete responseHeaders["content-security-policy"];
      delete responseHeaders["Content-Security-Policy"];
      callback({ responseHeaders });
    });
  }
}

export function createWindow(): void {
  forceEnglishLocale();
  allowVSCodeEmbedding();
  allowAiEmbedding();
  allowBrowserEmbedding();

  const mainWindow = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#1e1e2e", // Catppuccin Mocha: base — avoids white flash before renderer loads
    icon,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      sandbox: false,
      webviewTag: true
    }
  });

  mainWindow.on("ready-to-show", () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (/^https?:\/\//.test(details.url)) {
      shell.openExternal(details.url);
    }
    return { action: "deny" };
  });

  if (is.dev && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}
