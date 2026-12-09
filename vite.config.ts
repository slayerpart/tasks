import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";
import type { OAuthClient } from "./server/auth/auth.ts";
import { localApi } from "./server/dev/vite-plugin.ts";
import { appIcons } from "./server/app-icons.ts";
import { securityHeaders } from "./server/production/routes.ts";

/** An OAuth app from `.env.local`, for example GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. */
function oauthClient(
  env: Record<string, string>,
  provider: "google" | "github",
): Partial<Record<"google" | "github", OAuthClient>> {
  const prefix = provider.toUpperCase();
  const clientId = env[`${prefix}_CLIENT_ID`];
  const clientSecret = env[`${prefix}_CLIENT_SECRET`];
  if (clientId === undefined || clientSecret === undefined) return {};
  return { [provider]: { clientId, clientSecret } };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "");
  return {
    plugins: [
      react(),
      appIcons(),
      VitePWA({
        // A new version waits until the next start of the app, so it never changes during work.
        registerType: "prompt",
        // main.tsx registers the worker. An inline script would break the content security policy.
        injectRegister: false,
        manifest: {
          name: "Tasks",
          short_name: "Tasks",
          description: "Lists of tasks, ordered by priority.",
          start_url: "/",
          scope: "/",
          display: "standalone",
          // The surface of the Heat theme in light. The browser bar then follows the theme.
          background_color: "#fbf8f6",
          theme_color: "#fbf8f6",
          icons: [
            { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
            {
              src: "/icons/maskable-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,webmanifest,woff2}"],
          // Each page of the app is the same page. The API is never cached: the sync handles
          // a missing network itself.
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/api\//, /^\/mock-oauth\//],
          cleanupOutdatedCaches: true,
        },
      }),
      localApi({
        mockOAuth: env["TASKS_MOCK_OAUTH"] === "1",
        devDataDir: ".data/pglite",
        ...oauthClient(env, "google"),
        ...oauthClient(env, "github"),
      }),
    ],
    // The E2E tests run on the preview server, so they find what the policy of production blocks.
    preview: { headers: securityHeaders },
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: "unit",
            environment: "jsdom",
            include: ["src/**/*.test.{ts,tsx}"],
            exclude: ["src/**/*.browser.test.{ts,tsx}"],
            setupFiles: ["src/test-setup.ts"],
          },
        },
        {
          extends: true,
          test: {
            name: "server",
            environment: "node",
            include: ["server/**/*.test.ts"],
            // Each test starts its own Postgres in memory. On CI, that takes more than 5 s.
            testTimeout: 20_000,
          },
        },
        {
          extends: true,
          test: {
            name: "browser",
            include: ["src/**/*.browser.test.{ts,tsx}"],
            browser: {
              enabled: true,
              headless: true,
              provider: playwright(),
              instances: [{ browser: "chromium" }, { browser: "firefox" }, { browser: "webkit" }],
            },
          },
        },
      ],
    },
  };
});
