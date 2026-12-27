import { cpSync } from "fs";
import { posix, resolve } from "path";
import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import { normalizePath, type Plugin } from "vite";

const EXCALIDRAW_FONTS_SOURCE = resolve("node_modules/@excalidraw/excalidraw/dist/prod/fonts");
const EXCALIDRAW_FONTS_OUTPUT = resolve("out/renderer/fonts");
const EXCALIDRAW_FONTS_URL = "/fonts/";

// Excalidraw loads its fonts by path at runtime, so the bundler does not pick them up.
// Serve them from node_modules in dev and copy them next to index.html in builds.
function excalidrawFonts(): Plugin {
  return {
    name: "excalidraw-fonts",
    configureServer: (server) => {
      const devUrl = posix.join("/@fs/", normalizePath(EXCALIDRAW_FONTS_SOURCE), "/");
      server.middlewares.use((request, _response, next) => {
        if (request.url?.startsWith(EXCALIDRAW_FONTS_URL)) {
          request.url = request.url.replace(EXCALIDRAW_FONTS_URL, devUrl);
        }
        next();
      });
    },
    writeBundle: () => cpSync(EXCALIDRAW_FONTS_SOURCE, EXCALIDRAW_FONTS_OUTPUT, { recursive: true })
  };
}

export default defineConfig({
  main: {},
  preload: {
    build: {
      rollupOptions: {
        input: {
          index: resolve("src/preload/index.ts"),
          terminal: resolve("src/preload/terminal.ts")
        }
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        "@renderer": resolve("src/renderer/src")
      }
    },
    define: {
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version)
    },
    plugins: [react(), excalidrawFonts()],
    build: {
      rollupOptions: {
        input: {
          index: resolve("src/renderer/index.html"),
          terminal: resolve("src/renderer/terminal.html")
        }
      }
    }
  }
});
