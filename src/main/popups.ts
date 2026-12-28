import type { BrowserWindow, WebContents } from "electron";

const WEB_URL_REGEX = /^https?:\/\//i;
// Pages that only exist in the page that opened them, so they cannot move to another panel.
const OPENER_URL_REGEX = /^(about:blank|blob:)/i;
const ACTIVATING_INPUTS = new Set(["mouseDown", "mouseUp", "keyDown", "rawKeyDown", "touchEnd"]);
// Same delay as browsers: a page can open a window shortly after a click, not on its own.
const USER_ACTIVATION_MS = 5000;

// Links open in a new Browser panel. Popups, used by logins, open in a real window because they
// need to talk to the page that opened them.
function handlePopups(contents: WebContents, mainWindow: BrowserWindow): void {
  let lastInputAt = 0;

  contents.on("input-event", (_event, input) => {
    if (ACTIVATING_INPUTS.has(input.type)) lastInputAt = Date.now();
  });

  contents.setWindowOpenHandler(({ url, disposition, postBody }) => {
    const isActivated = Date.now() - lastInputAt < USER_ACTIVATION_MS;
    lastInputAt = 0; // one window per click
    if (!isActivated || mainWindow.isDestroyed()) return { action: "deny" };

    const isWebUrl = WEB_URL_REGEX.test(url);
    if (isWebUrl && disposition !== "new-window" && !postBody) {
      mainWindow.webContents.send("browser:openPanel", url);
      return { action: "deny" };
    }
    // An empty URL is what window.open() without arguments gives.
    if (!isWebUrl && url !== "" && !OPENER_URL_REGEX.test(url)) return { action: "deny" };
    return {
      action: "allow",
      overrideBrowserWindowOptions: { parent: mainWindow, autoHideMenuBar: true }
    };
  });

  contents.on("did-create-window", (popup) => {
    // There is no address bar: show which site the popup belongs to.
    popup.on("page-title-updated", (event, title) => {
      const url = popup.webContents.getURL();
      if (!WEB_URL_REGEX.test(url)) return;
      event.preventDefault();
      popup.setTitle(`${new URL(url).host} - ${title}`);
    });
    handlePopups(popup.webContents, mainWindow);
  });
}

// Only webviews with the allowpopups attribute can open windows.
export function handlePanelPopups(mainWindow: BrowserWindow): void {
  mainWindow.webContents.on("did-attach-webview", (_event, contents) =>
    handlePopups(contents, mainWindow)
  );
}
