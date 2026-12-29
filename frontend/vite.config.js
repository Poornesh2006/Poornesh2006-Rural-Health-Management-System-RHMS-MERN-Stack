import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icon.svg"],
      manifest: {
        name: "RHMS Portal",
        short_name: "RHMS",
        description: "Rural Health Management System",
        theme_color: "#0f766e",
        background_color: "#f5f7f8",
        display: "standalone",
        start_url: "/",
        icons: [
          {
            src: "/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico}"],
        // Adds the push / notification-click handlers to the generated service worker.
        importScripts: ["/push-sw.js"],
        runtimeCaching: [
          {
            // Bundled fonts: kept after the first download so Tamil text renders offline.
            urlPattern: ({ request }) => request.destination === "font",
            handler: "CacheFirst",
            options: { cacheName: "fonts", expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith("/api/v1/health"),
            handler: "NetworkFirst",
            options: {
              cacheName: "health-cache",
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith("/api/v1"),
            handler: "NetworkOnly",
          },
        ],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    port: 5173,
  },
});
