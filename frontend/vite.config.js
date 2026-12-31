import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// The public address, used in link previews, the sitemap and robots.txt.
// Render provides RENDER_EXTERNAL_URL; set VITE_SITE_URL when a custom domain is added.
const siteUrl = (process.env.VITE_SITE_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:5173").replace(/\/$/, "");

/** Shown by the installed app for pages that need the internet (such as the guide). Words come from the language files. */
function offlinePage() {
  const [en, ta] = ["en", "ta"].map((code) => JSON.parse(readFileSync(new URL(`./src/i18n/locales/${code}.json`, import.meta.url), "utf8")).offlinePage);
  const part = (lang, text) => `<section lang="${lang}"><h1>${text.title}</h1><p>${text.text}</p><p><a href="">${text.retry}</a> <a class="plain" href="/">${text.home}</a></p></section>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><title>RHMS</title><link rel="icon" href="/icon.svg"><style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:24px;box-sizing:border-box;font:16px/1.5 Inter,"Noto Sans Tamil",system-ui,sans-serif;background:Canvas;color:CanvasText;text-align:center}img{width:72px}section{max-width:26rem}h1{font-size:1.4rem;margin:0}a{display:inline-block;padding:10px 20px;border-radius:8px;background:#0f766e;color:#fff;text-decoration:none;font-weight:600;margin:4px}a.plain{background:none;color:inherit;text-decoration:underline}</style></head><body><img src="/icon.svg" alt="RHMS">${part("en", en)}${part("ta", ta)}</body></html>`;
}

/** Fills in %SITE_URL% and writes robots.txt and sitemap.xml. */
const siteFiles = {
  name: "site-files",
  transformIndexHtml: (html) => ({
    html: html.replaceAll("%SITE_URL%", siteUrl),
    // Opens the connection to the server while the app is still downloading.
    tags: process.env.VITE_API_URL ? [{ tag: "link", attrs: { rel: "preconnect", href: new URL(process.env.VITE_API_URL).origin, crossorigin: "" } }] : [],
  }),
  generateBundle() {
    const pages = ["/", "/about", "/download", "/signup", "/login", "/privacy", "/terms", "/guide/", "/guide/how-to/", "/guide/videos/"];
    this.emitFile({ type: "asset", fileName: "offline.html", source: offlinePage() });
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
      includeAssets: ["icon.svg", "icons/icon-192.png"],
      manifest: {
        id: "/",
        name: "RHMS",
        short_name: "RHMS",
        description: "Rural Primary Health and Visit History Management System: visits, medicine reminders and health records for your family.",
        lang: "en",
        categories: ["health", "medical"],
        theme_color: "#0f766e",
        background_color: "#f5f7f8",
        display: "standalone",
        display_override: ["standalone", "minimal-ui"],
        // Straight to sign in, or to the home page when already signed in.
        start_url: "/login",
        // Lets Chrome on Android tell the website that the app is already there.
        related_applications: [{ platform: "webapp", url: `${siteUrl}/manifest.webmanifest` }],
        prefer_related_applications: false,
        scope: "/",
        icons: [
          ...[48, 72, 96, 128, 144, 192, 256, 384, 512].map((size) => ({ src: `/icons/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
          ...[192, 512].map((size) => ({ src: `/icons/maskable-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "maskable" })),
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
        ],
        // Pictures in the browser's install window.
        screenshots: [
          { src: "/install/phone.jpg", sizes: "780x1688", type: "image/jpeg", form_factor: "narrow" },
          { src: "/install/computer.jpg", sizes: "1280x800", type: "image/jpeg", form_factor: "wide" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg}"],
        // Large and rarely needed: fetched when used, not on the first visit.
        globIgnores: ["**/QrScanner-*.js", "**/PostLoginIntro-*.js", "guide/**", "downloads/**"],
        // Adds the push / notification-click handlers to the generated service worker.
        importScripts: ["/push-sw.js"],
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) => request.mode === "navigate" && url.pathname.startsWith("/guide"),
            handler: "NetworkOnly",
            options: { precacheFallback: { fallbackURL: "/offline.html" } },
          },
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
        navigateFallbackDenylist: [/^\/api\//, /^\/guide/, /^\/downloads\//, /^\/\.well-known\//, /^\/offline\.html/],
      },
    }),
  ],
  server: {
    port: 5173,
  },
});
