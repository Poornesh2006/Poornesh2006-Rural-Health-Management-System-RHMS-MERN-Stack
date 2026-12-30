import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// The public address, used in link previews, the sitemap and robots.txt.
// Render provides RENDER_EXTERNAL_URL; set VITE_SITE_URL when a custom domain is added.
const siteUrl = (process.env.VITE_SITE_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:5173").replace(/\/$/, "");

/** Fills in %SITE_URL% and writes robots.txt and sitemap.xml. */
const siteFiles = {
  name: "site-files",
  transformIndexHtml: (html) => ({
    html: html.replaceAll("%SITE_URL%", siteUrl),
    // Opens the connection to the server while the app is still downloading.
    tags: process.env.VITE_API_URL ? [{ tag: "link", attrs: { rel: "preconnect", href: new URL(process.env.VITE_API_URL).origin, crossorigin: "" } }] : [],
  }),
  generateBundle() {
    const pages = ["/", "/about", "/signup", "/login", "/privacy", "/terms", "/guide/"];
    this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\nDisallow: /stop/\nSitemap: ${siteUrl}/sitemap.xml\n` });
    this.emitFile({
      type: "asset",
      fileName: "sitemap.xml",
      source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((page) => `<url><loc>${siteUrl}${page}</loc></url>`).join("")}</urlset>\n`,
    });
  },
};

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        // Libraries change rarely, so phones keep them cached between updates.
        manualChunks: { react: ["react", "react-dom", "react-router-dom"], libs: ["axios", "i18next", "react-i18next"] },
      },
    },
  },
  plugins: [
    react(),
    siteFiles,
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "icons/*.png"],
      manifest: {
        id: "/",
        name: "RHMS – Rural Primary Health and Visit History Management System",
        short_name: "RHMS",
        description: "Visits, medicine reminders and health records for your family.",
        lang: "en",
        categories: ["health", "medical"],
        theme_color: "#0f766e",
        background_color: "#f5f7f8",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg}"],
        // Large and rarely needed: fetched when used, not on the first visit.
        globIgnores: ["**/QrScanner-*.js", "**/PostLoginIntro-*.js"],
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
        // The project guide is a page of its own: opened from the site, never saved with the app.
        navigateFallbackDenylist: [/^\/api\//, /^\/guide/],
        globIgnores: ["guide/**"],
      },
    }),
  ],
  server: {
    port: 5173,
  },
});
