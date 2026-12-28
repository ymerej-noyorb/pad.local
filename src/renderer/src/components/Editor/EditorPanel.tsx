import { useEffect, useRef, useState } from "react";
import { IconBrandVscode } from "@tabler/icons-react";
import { colorsByTheme } from "../../theme";
import { patchWebviewIframeHeight } from "../../lib/patchWebview";
import {
  FULLSCREEN_INJECT_SCRIPT,
  FULLSCREEN_Z_INDEX,
  registerFullscreenListeners
} from "../../lib/webviewFullscreen";
import Icon from "../Icon";
import LoadingOverlay from "../LoadingOverlay";
import type { EditorError, EditorType } from "../../../../shared/types";

const ERROR_TITLE_FONT_SIZE = 16;
const LOADING_BORDER_RADIUS = 4;
const ERROR_GAP = 8;
const LOADING_FONT_FAMILY = "monospace";
const LOADING_FONT_SIZE = 14;
const LOADING_ICON_SIZE = 48;
const TABLER_STROKE = 1.5;
const EDITOR_ORIGIN_REGEX = /^http:\/\/localhost:\d+/;

const TEXT = {
  labels: {
    vscode: "VS Code",
    cursor: "Cursor",
    windsurf: "Windsurf",
    vscodium: "VSCodium"
  } satisfies Record<EditorType, string>,
  errors: {
    notFound: {
      title: (label: string) => `${label} not found`,
      hint: (label: string) => `Install ${label} and restart the app.`
    },
    startFailed: {
      title: (label: string) => `${label} could not start`,
      hint: (label: string) => `Check that ${label} opens on its own, then add a new editor panel.`
    }
  } satisfies Record<EditorError, Record<"title" | "hint", (label: string) => string>>
} as const;

function getEditorIcon(editorType: EditorType): React.JSX.Element {
  switch (editorType) {
    case "vscode":
      return <IconBrandVscode size={LOADING_ICON_SIZE} stroke={TABLER_STROKE} />;
    case "cursor":
      return <Icon name="cursor" size={LOADING_ICON_SIZE} />;
    case "windsurf":
      return <Icon name="windsurf" size={LOADING_ICON_SIZE} />;
    case "vscodium":
      return <Icon name="vscodium" size={LOADING_ICON_SIZE} />;
  }
}

interface EditorProps {
  editorType: EditorType;
  theme: "dark" | "light";
  scrollLocked: boolean;
}

export default function Editor({
  editorType,
  theme,
  scrollLocked
}: EditorProps): React.JSX.Element {
  const [serverReady, setServerReady] = useState(false);
  const [webviewLoaded, setWebviewLoaded] = useState(false);
  const [editorError, setEditorError] = useState<EditorError | null>(null);
  const [editorUrl, setEditorUrl] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const webviewRef = useRef<Electron.WebviewTag>(null);
  const themeColors = colorsByTheme[theme];
  const label = TEXT.labels[editorType];

  useEffect(() => {
    const handleReady = (): void => {
      Promise.all([
        window.api.getEditorPort(editorType),
        window.api.loadEditorUrl(editorType)
      ]).then(([port, savedUrl]) => {
        const baseUrl = `http://localhost:${port}`;
        // The saved URL may come from a session that used another port.
        setEditorUrl(savedUrl?.replace(EDITOR_ORIGIN_REGEX, baseUrl) ?? baseUrl);
        setServerReady(true);
        setEditorError(null); // another panel may have started the editor since
      });
    };

    const unsubscribeError = window.api.onEditorError((type, error) => {
      if (type === editorType) setEditorError(error);
    });

    const unsubscribeReady = window.api.onEditorReady((type) => {
      if (type === editorType) handleReady();
    });

    // First: it clears the error of a previous attempt.
    window.api.startEditor(editorType);

    window.api.checkEditorError(editorType).then((error) => {
      if (error) setEditorError(error);
    });

    window.api.checkEditorReady(editorType).then((isReady) => {
      if (isReady) handleReady();
    });

    return () => {
      unsubscribeError();
      unsubscribeReady();
    };
  }, [editorType]);

  // Attach dom-ready listener once the webview is in the DOM.
  useEffect(() => {
    const webview = webviewRef.current;
    if (!webview) return;

    const handleDomReady = (): void => {
      patchWebviewIframeHeight(webview);
      webview.executeJavaScript(FULLSCREEN_INJECT_SCRIPT).catch(() => undefined);

      // Wait for VS Code's workbench to finish initialising before revealing the editor.
      // VS Code sets document.title once the workbench is fully rendered (~500 ms after
      // dom-ready). Revealing only then prevents any flash of unstyled content.
      webview
        .executeJavaScript(
          `
        new Promise((resolve) => {
          const check = () => {
            if (document.title.length > 0) { resolve(); return; }
            setTimeout(check, 50);
          };
          check();
        })
      `
        )
        .then(() => {
          setWebviewLoaded(true);
          webview
            .executeJavaScript("window.dispatchEvent(new Event('resize'))")
            .catch(() => undefined);
        })
        .catch(() => {
          setWebviewLoaded(true);
        });
    };

    const handleDidNavigate = (event: { url: string }): void => {
      const { url } = event;
      window.api.getEditorPort(editorType).then((port) => {
        const baseUrl = `http://localhost:${port}`;
        if (url.startsWith(baseUrl) && (url.includes("?folder=") || url.includes("?workspace="))) {
          window.api.saveEditorUrl(editorType, url).catch(() => undefined);
        }
      });
    };

    const detachFullscreen = registerFullscreenListeners(webview, setIsFullscreen);

    webview.addEventListener("dom-ready", handleDomReady);
    webview.addEventListener("did-navigate", handleDidNavigate);
    return () => {
      webview.removeEventListener("dom-ready", handleDomReady);
      webview.removeEventListener("did-navigate", handleDidNavigate);
      detachFullscreen();
    };
  }, [serverReady, editorUrl, editorType]);

  const containerStyle: React.CSSProperties = isFullscreen
    ? {
        position: "fixed",
        inset: 0,
        zIndex: FULLSCREEN_Z_INDEX,
        borderRadius: 0,
        overflow: "hidden",
        pointerEvents: "auto"
      }
    : {
        width: "100%",
        height: "100%",
        position: "relative",
        borderRadius: LOADING_BORDER_RADIUS,
        overflow: "hidden",
        pointerEvents: scrollLocked ? "none" : "auto"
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

  const errorStyle: React.CSSProperties = {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: ERROR_GAP,
    fontFamily: LOADING_FONT_FAMILY,
    background: themeColors.base,
    userSelect: "none",
    pointerEvents: "none"
  };

  if (editorError) {
    return (
      <div style={containerStyle}>
        <div style={errorStyle}>
          <span style={{ fontSize: ERROR_TITLE_FONT_SIZE, color: themeColors.red }}>
            {TEXT.errors[editorError].title(label)}
          </span>
          <span style={{ fontSize: LOADING_FONT_SIZE, color: themeColors.text }}>
            {TEXT.errors[editorError].hint(label)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      {serverReady && editorUrl !== null && (
        <webview ref={webviewRef} src={editorUrl} style={webviewStyle} />
      )}
      <LoadingOverlay
        icon={getEditorIcon(editorType)}
        color={themeColors.overlay0}
        background={themeColors.base}
        loaded={webviewLoaded}
      />
    </div>
  );
}
