import { useEffect, useRef, useState } from "react";
import {
  IconArrowLeft,
  IconArrowRight,
  IconWorld,
  IconBug,
  IconRefresh,
  IconDevices,
  IconHandFinger
} from "@tabler/icons-react";
import DeviceDropdown from "./DeviceDropdown";
import { colorsByTheme } from "../../theme";
import { isLocalUrl, moveToServer, normalizeUrl } from "../../lib/normalizeUrl";
import { ALLOW_POPUPS } from "../../lib/webviewPopups";
import type { ServerAddress } from "../../../../shared/types";
import { patchWebviewIframeHeight } from "../../lib/patchWebview";
import {
  FULLSCREEN_INJECT_SCRIPT,
  FULLSCREEN_Z_INDEX,
  registerFullscreenListeners
} from "../../lib/webviewFullscreen";
import LoadingOverlay from "../LoadingOverlay";

const TOP_BAR_HEIGHT = 40;
const ICON_SIZE = 16;
const DEVTOOLS_ICON_SIZE = 14;
const INPUT_FONT_SIZE = 13;
const DIMENSION_INPUT_WIDTH = 56;
const BORDER_RADIUS = 4;
const TABLER_STROKE = 1.5;
const DISABLED_OPACITY = 0.4;
const FAILURE_Z_INDEX = 9999; // above the loading overlay
const RETRY_DELAY_MS = 2000;
// Chromium error codes: https://source.chromium.org/chromium/chromium/src/+/main:net/base/net_error_list.h
const ERROR_ABORTED = -3; // stopped by another navigation or a download
const ERROR_CONNECTION_REFUSED = -102;

const TEXT = {
  addressPlaceholder: "Enter URL (e.g. http://localhost:3000)",
  back: "Back",
  forward: "Forward",
  refresh: "Refresh",
  loadFailed: (url: string) => `Could not open ${url}`,
  serverStopped: "No server answers there yet. The page will open as soon as one does.",
  retry: "Try again",
  touchOn: "Touch simulation: on",
  touchOff: "Touch simulation: off",
  waitingForServer: "Waiting for the server…",
  portShared: (host: string) =>
    `Another project already uses ${host}, so its page could open here. Stop that project's server, then press Enter in the address bar.`,
  responsive: "Responsive",
  devtools: "DevTools",
  dimensionSeparator: "×"
} as const;

interface LoadFailure {
  url: string;
  reason: string;
  // A local server that is stopped or still starting.
  isServerStopped: boolean;
}

interface BrowserPanelProps {
  url: string;
  // Terminal running the server whose page is shown here.
  serverTerminalId?: string;
  touchCapable: boolean;
  touchEnabled: boolean;
  width: number;
  height: number;
  theme: "dark" | "light";
  scrollLocked: boolean;
  onResize: (width: number, height: number) => void;
  onUrlChange: (url: string) => void;
  // The user typed the address of a server that does not print it: stop waiting for it.
  onLeaveServer: () => void;
  onTouchStateChange: (touchCapable: boolean, touchEnabled: boolean) => void;
}

export default function BrowserPanel({
  url: initialUrl,
  serverTerminalId,
  touchCapable: initialTouchCapable,
  touchEnabled: initialTouchEnabled,
  width,
  height,
  theme,
  scrollLocked,
  onResize,
  onUrlChange,
  onLeaveServer,
  onTouchStateChange
}: BrowserPanelProps): React.JSX.Element {
  const [waitsForServer] = useState(
    () => serverTerminalId !== undefined && (initialUrl === "" || isLocalUrl(initialUrl))
  );
  const [savedUrl] = useState(() => normalizeUrl(initialUrl));
  const [src, setSrc] = useState(waitsForServer ? "" : savedUrl);
  const [addressInput, setAddressInput] = useState(savedUrl);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [sharedHost, setSharedHost] = useState<string | null>(null);
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [backHovered, setBackHovered] = useState(false);
  const [forwardHovered, setForwardHovered] = useState(false);
  const [devtoolsHovered, setDevtoolsHovered] = useState(false);
  const [refreshHovered, setRefreshHovered] = useState(false);
  const [touchCapable, setTouchCapable] = useState(initialTouchCapable);
  const [touchEnabled, setTouchEnabled] = useState(initialTouchEnabled);
  const [touchHovered, setTouchHovered] = useState(false);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [devicesHovered, setDevicesHovered] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const webviewRef = useRef<Electron.WebviewTag>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const onUrlChangeRef = useRef(onUrlChange);
  useEffect(() => {
    onUrlChangeRef.current = onUrlChange;
  }, [onUrlChange]);
  const onTouchStateChangeRef = useRef(onTouchStateChange);
  useEffect(() => {
    onTouchStateChangeRef.current = onTouchStateChange;
  }, [onTouchStateChange]);
  const isTouchStateMounted = useRef(false);
  useEffect(() => {
    if (!isTouchStateMounted.current) {
      isTouchStateMounted.current = true;
      return;
    }
    onTouchStateChangeRef.current(touchCapable, touchEnabled);
  }, [touchCapable, touchEnabled]);
  const themeColors = colorsByTheme[theme];

  const loaded = loadedSrc === src;

  useEffect(() => {
    const webview = webviewRef.current;
    if (!webview || !src) return;

    const handleDomReady = (): void => {
      patchWebviewIframeHeight(webview);
      setLoadedSrc(src);
      webview.executeJavaScript(FULLSCREEN_INJECT_SCRIPT).catch(() => undefined);
    };

    let failedUrl: string | null = null;

    const updateHistoryButtons = (): void => {
      setCanGoBack(webview.canGoBack());
      setCanGoForward(webview.canGoForward());
    };

    const handleDidNavigate = (event: Electron.DidNavigateEvent): void => {
      failedUrl = null;
      setFailure(null);
      updateHistoryButtons();
      setAddressInput(event.url);
      onUrlChangeRef.current(event.url);
    };

    const handleDidNavigateInPage = (event: Electron.DidNavigateInPageEvent): void => {
      if (!event.isMainFrame) return;
      updateHistoryButtons();
      setAddressInput(event.url);
      onUrlChangeRef.current(event.url);
    };

    const handleDidFailLoad = (event: Electron.DidFailLoadEvent): void => {
      if (!event.isMainFrame || event.errorCode === ERROR_ABORTED) return;
      updateHistoryButtons();
      // Only the first time: the user may be typing another address between two attempts.
      if (event.validatedURL !== failedUrl) setAddressInput(event.validatedURL);
      failedUrl = event.validatedURL;
      setFailure({
        url: event.validatedURL,
        reason: event.errorDescription,
        isServerStopped:
          event.errorCode === ERROR_CONNECTION_REFUSED && isLocalUrl(event.validatedURL)
      });
    };

    const detachFullscreen = registerFullscreenListeners(webview, setIsFullscreen);

    webview.addEventListener("dom-ready", handleDomReady);
    webview.addEventListener("did-navigate", handleDidNavigate);
    webview.addEventListener("did-navigate-in-page", handleDidNavigateInPage);
    webview.addEventListener("did-fail-load", handleDidFailLoad);
    return () => {
      webview.removeEventListener("dom-ready", handleDomReady);
      webview.removeEventListener("did-navigate", handleDidNavigate);
      webview.removeEventListener("did-navigate-in-page", handleDidNavigateInPage);
      webview.removeEventListener("did-fail-load", handleDidFailLoad);
      detachFullscreen();
    };
  }, [src]);

  useEffect(() => {
    if (!waitsForServer || !serverTerminalId) return;
    // The port can change from one start to the next.
    const openServer = ({ url, isPortShared }: ServerAddress): void => {
      const pageUrl = moveToServer(savedUrl, url);
      if (isPortShared) {
        setSharedHost(new URL(url).host);
        setAddressInput(pageUrl);
        return;
      }
      setSrc((current) => current || pageUrl); // unless the user went elsewhere
    };
    const unsubscribe = window.api.onServer((terminalId, server) => {
      if (terminalId === serverTerminalId) openServer(server);
    });
    window.api.getServer(serverTerminalId).then((server) => {
      if (server) openServer(server);
    });
    return unsubscribe;
  }, [waitsForServer, serverTerminalId, savedUrl]);

  // Each failed attempt gives a new failure, which schedules the next one.
  useEffect(() => {
    if (!failure?.isServerStopped) return;
    const timer = setTimeout(() => webviewRef.current?.reload(), RETRY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [failure]);

  function handleNavigate(): void {
    const normalized = normalizeUrl(addressInput);
    if (!normalized) return;
    setFailure(null);
    if (normalized === src) {
      // The page may have changed since: setting the same source again would do nothing.
      webviewRef.current?.loadURL(normalized).catch(() => undefined); // see handleDidFailLoad
    }
    setSrc(normalized);
    setAddressInput(normalized);
    onUrlChange(normalized);
    if (waitsForServer && !src && isLocalUrl(normalized)) onLeaveServer();
  }

  function handleAddressKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Enter") handleNavigate();
  }

  useEffect(() => {
    if (!touchEnabled) return;

    const webview = webviewRef.current;
    if (!webview) return;

    let disposed = false;
    // Kept while touch is active: getWebContentsId() throws once the webview has left the page,
    // which is already the case when this effect is cleaned up.
    let emulatedId: number | null = null;

    const stopEmulation = (): void => {
      if (emulatedId === null) return;
      window.api.browserSetTouchEmulation(emulatedId, false);
      emulatedId = null;
    };

    const syncCdp = (inside: boolean): void => {
      if (!inside) {
        stopEmulation();
        return;
      }
      if (emulatedId !== null) return;
      try {
        emulatedId = webview.getWebContentsId();
      } catch {
        return; // webview not ready yet, retried on the next poll
      }
      window.api.browserSetTouchEmulation(emulatedId, true);
    };

    // DOM mouse events are unreliable here: CDP setEmitTouchEventsForMouse operates at the
    // Chromium compositor level and converts/consumes hover mousemove across the entire window,
    // so document.mousemove and container.mouseleave do not fire during hover.
    // Polling screen.getCursorScreenPoint() from the main process bypasses the event pipeline.
    const POLL_INTERVAL_MS = 50;
    const pollId = setInterval(async () => {
      const pos = await window.api.getCursorPosition();
      if (disposed) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const inside =
        pos.x >= rect.left && pos.x <= rect.right && pos.y >= rect.top && pos.y <= rect.bottom;
      syncCdp(inside);
    }, POLL_INTERVAL_MS);

    return () => {
      disposed = true;
      clearInterval(pollId);
      stopEmulation();
    };
  }, [touchEnabled]);

  function handleToggleTouch(): void {
    setTouchEnabled((prev) => !prev);
  }

  function commitWidth(rawValue: string): void {
    const value = Number(rawValue);
    if (value > 0) onResize(value, height);
  }

  function commitHeight(rawValue: string): void {
    const value = Number(rawValue);
    if (value > 0) onResize(width, value + TOP_BAR_HEIGHT);
  }

  const topBarStyle: React.CSSProperties = {
    height: TOP_BAR_HEIGHT,
    display: "flex",
    alignItems: "center",
    gap: "0.375rem",
    padding: "0 0.5rem",
    background: themeColors.surface0,
    borderBottom: `1px solid ${themeColors.surface1}`,
    flexShrink: 0,
    overflow: "hidden",
    pointerEvents: "auto"
  };

  const addressInputStyle: React.CSSProperties = {
    flex: 1,
    height: 26,
    padding: "0 0.5rem",
    background: themeColors.base,
    border: `1px solid ${themeColors.surface1}`,
    borderRadius: BORDER_RADIUS,
    color: themeColors.text,
    fontSize: INPUT_FONT_SIZE,
    outline: "none",
    minWidth: 0,
    fontFamily: "inherit"
  };

  const dimInputStyle: React.CSSProperties = {
    width: DIMENSION_INPUT_WIDTH,
    height: 26,
    padding: "0 0.25rem",
    background: themeColors.base,
    border: `1px solid ${themeColors.surface1}`,
    borderRadius: BORDER_RADIUS,
    color: themeColors.text,
    fontSize: INPUT_FONT_SIZE,
    outline: "none",
    textAlign: "center",
    fontFamily: "inherit",
    flexShrink: 0
  };

  const iconButtonStyle = (hovered: boolean, disabled = false): React.CSSProperties => ({
    height: 26,
    width: 26,
    padding: 0,
    background: hovered && !disabled ? themeColors.surface1 : "transparent",
    border: `1px solid ${themeColors.surface1}`,
    borderRadius: BORDER_RADIUS,
    color: themeColors.text,
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? DISABLED_OPACITY : 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0
  });

  const devtoolsButtonStyle: React.CSSProperties = {
    height: 26,
    padding: "0 0.4rem",
    background: devtoolsHovered ? themeColors.surface1 : "transparent",
    border: `1px solid ${themeColors.surface1}`,
    borderRadius: BORDER_RADIUS,
    color: themeColors.text,
    fontSize: INPUT_FONT_SIZE - 1,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "0.25rem",
    flexShrink: 0,
    whiteSpace: "nowrap",
    fontFamily: "inherit"
  };

  const separatorStyle: React.CSSProperties = {
    color: themeColors.overlay0,
    fontSize: INPUT_FONT_SIZE,
    flexShrink: 0,
    userSelect: "none"
  };

  const containerStyle: React.CSSProperties = isFullscreen
    ? {
        position: "fixed",
        inset: 0,
        zIndex: FULLSCREEN_Z_INDEX,
        display: "flex",
        flexDirection: "column",
        borderRadius: 0,
        overflow: "hidden",
        background: themeColors.base
      }
    : {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        borderRadius: BORDER_RADIUS,
        overflow: "hidden",
        background: themeColors.base
      };

  const webviewContainerStyle: React.CSSProperties = {
    flex: 1,
    position: "relative",
    overflow: "hidden",
    pointerEvents: scrollLocked && !isFullscreen ? "none" : "auto"
  };

  const webviewStyle: React.CSSProperties = {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    display: "block",
    border: "none"
  };

  function handleDeviceSelect(
    deviceWidth: number,
    deviceHeight: number,
    touchCapable: boolean
  ): void {
    if (!touchCapable && touchEnabled) setTouchEnabled(false);
    setTouchCapable(touchCapable);
    onResize(deviceWidth, deviceHeight + TOP_BAR_HEIGHT);
    setDevicesOpen(false);
  }

  return (
    <div ref={containerRef} style={containerStyle}>
      <div style={topBarStyle}>
        <button
          style={iconButtonStyle(backHovered, !canGoBack)}
          disabled={!canGoBack}
          onClick={() => webviewRef.current?.goBack()}
          onMouseEnter={() => setBackHovered(true)}
          onMouseLeave={() => setBackHovered(false)}
          title={TEXT.back}
        >
          <IconArrowLeft size={ICON_SIZE} stroke={TABLER_STROKE} />
        </button>
        <button
          style={iconButtonStyle(forwardHovered, !canGoForward)}
          disabled={!canGoForward}
          onClick={() => webviewRef.current?.goForward()}
          onMouseEnter={() => setForwardHovered(true)}
          onMouseLeave={() => setForwardHovered(false)}
          title={TEXT.forward}
        >
          <IconArrowRight size={ICON_SIZE} stroke={TABLER_STROKE} />
        </button>
        <button
          style={iconButtonStyle(refreshHovered)}
          onClick={() => webviewRef.current?.reload()}
          onMouseEnter={() => setRefreshHovered(true)}
          onMouseLeave={() => setRefreshHovered(false)}
          title={TEXT.refresh}
        >
          <IconRefresh size={ICON_SIZE} stroke={TABLER_STROKE} />
        </button>
        <input
          type="text"
          value={addressInput}
          onChange={(event) => setAddressInput(event.target.value)}
          onKeyDown={handleAddressKeyDown}
          placeholder={TEXT.addressPlaceholder}
          style={addressInputStyle}
        />
        {!touchCapable && (
          <>
            <input
              key={"w" + width}
              type="number"
              defaultValue={Math.round(width)}
              onBlur={(event) => commitWidth(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitWidth(event.currentTarget.value);
              }}
              style={dimInputStyle}
            />
            <span style={separatorStyle}>{TEXT.dimensionSeparator}</span>
            <input
              key={"h" + height}
              type="number"
              defaultValue={Math.round(height) - TOP_BAR_HEIGHT}
              onBlur={(event) => commitHeight(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitHeight(event.currentTarget.value);
              }}
              style={dimInputStyle}
            />
          </>
        )}
        <button
          style={iconButtonStyle(devicesHovered)}
          onClick={() => setDevicesOpen((open) => !open)}
          onMouseEnter={() => setDevicesHovered(true)}
          onMouseLeave={() => setDevicesHovered(false)}
          title={TEXT.responsive}
        >
          <IconDevices size={ICON_SIZE} stroke={TABLER_STROKE} />
        </button>
        {touchCapable && (
          <button
            style={{
              ...iconButtonStyle(touchHovered || touchEnabled),
              color: touchEnabled ? themeColors.blue : themeColors.text
            }}
            onClick={handleToggleTouch}
            onMouseEnter={() => setTouchHovered(true)}
            onMouseLeave={() => setTouchHovered(false)}
            title={touchEnabled ? TEXT.touchOn : TEXT.touchOff}
          >
            <IconHandFinger size={ICON_SIZE} stroke={TABLER_STROKE} />
          </button>
        )}
        <button
          style={devtoolsButtonStyle}
          onClick={() => webviewRef.current?.openDevTools()}
          onMouseEnter={() => setDevtoolsHovered(true)}
          onMouseLeave={() => setDevtoolsHovered(false)}
          title={TEXT.devtools}
        >
          <IconBug size={DEVTOOLS_ICON_SIZE} stroke={TABLER_STROKE} />
          {/* Phone-sized panels need the room for the address. */}
          {!touchCapable && TEXT.devtools}
        </button>
      </div>
      <div style={webviewContainerStyle}>
        {src && (
          <webview
            ref={webviewRef}
            src={src}
            partition="persist:browser"
            allowpopups={ALLOW_POPUPS}
            style={webviewStyle}
          />
        )}
        {src && (
          <LoadingOverlay
            icon={<IconWorld size={48} stroke={TABLER_STROKE} color={themeColors.overlay0} />}
            color={themeColors.overlay0}
            background={themeColors.base}
            loaded={loaded}
          />
        )}
        {failure && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: FAILURE_Z_INDEX,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.75rem",
              padding: "1rem",
              background: themeColors.base,
              color: themeColors.text,
              fontSize: INPUT_FONT_SIZE,
              textAlign: "center",
              overflowWrap: "anywhere"
            }}
          >
            <strong>{TEXT.loadFailed(failure.url)}</strong>
            <span>{failure.isServerStopped ? TEXT.serverStopped : failure.reason}</span>
            <button
              style={{ ...devtoolsButtonStyle, background: themeColors.surface1 }}
              onClick={() => webviewRef.current?.reload()}
            >
              {TEXT.retry}
            </button>
          </div>
        )}
        {!src && waitsForServer && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              padding: "1rem",
              color: themeColors.text,
              fontSize: INPUT_FONT_SIZE,
              textAlign: "center"
            }}
          >
            {sharedHost ? TEXT.portShared(sharedHost) : TEXT.waitingForServer}
          </div>
        )}
        {devicesOpen && (
          <DeviceDropdown
            theme={theme}
            onSelect={handleDeviceSelect}
            onClose={() => setDevicesOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
