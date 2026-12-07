import { Resvg } from "@resvg/resvg-js";
import type { Plugin } from "vite";
import { appIconSvg, faviconFiles, faviconSvg } from "../src/theme/favicon.ts";
import { themes } from "../src/theme/theme.ts";

/** The PNG icons of the manifest and of iOS, which take no SVG. All are in Heat. */
export const pngIcons = [
  // The tile with its rounded corners, for places that show an icon as it is.
  { path: "/icons/icon-192.png", size: 192, svg: () => faviconSvg(themes.heat, "light") },
  { path: "/icons/icon-512.png", size: 512, svg: () => faviconSvg(themes.heat, "light") },
  // Full rows, because Android and iOS cut the shape of a home screen icon themselves.
  { path: "/icons/maskable-512.png", size: 512, svg: () => appIconSvg(themes.heat) },
  { path: "/icons/apple-touch-icon.png", size: 180, svg: () => appIconSvg(themes.heat) },
] as const;

function png(svg: string, size: number): Buffer {
  return new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
}

/**
 * Writes the icons into the build, and serves them during development: an SVG favicon for each
 * theme, and the PNG icons. They come from the themes, so the repository holds no copies that
 * can get old.
 */
export function appIcons(): Plugin {
  const files = new Map<string, { type: string; source: () => string | Buffer }>([
    ...faviconFiles().map(
      ({ path, svg }) => [path, { type: "image/svg+xml", source: () => svg }] as const,
    ),
    ...pngIcons.map(
      ({ path, size, svg }) =>
        [path, { type: "image/png", source: () => png(svg(), size) }] as const,
    ),
  ]);
  return {
    name: "tasks-app-icons",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const file = request.url === undefined ? undefined : files.get(request.url);
        if (file === undefined) {
          next();
          return;
        }
        response.setHeader("Content-Type", file.type);
        response.end(file.source());
      });
    },
    generateBundle() {
      for (const [path, file] of files) {
        this.emitFile({ type: "asset", fileName: path.slice(1), source: file.source() });
      }
    },
  };
}
