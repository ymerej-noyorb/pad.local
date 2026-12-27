// Excalidraw falls back to downloading its fonts from a CDN, which the CSP blocks.
// Point it to the bundled copies instead (see excalidrawFonts in electron.vite.config.ts).
// This module must be imported before Excalidraw, which reads the path when it loads.
declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH: string;
  }
}

window.EXCALIDRAW_ASSET_PATH = new URL("./", window.location.href).href;

export {};
