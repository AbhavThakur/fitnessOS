import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const vercel = JSON.parse(
  readFileSync(new URL("./vercel.json", import.meta.url), "utf8"),
);

export default defineConfig({
  // `npm run preview` then follows the same security rules as the live site
  preview: {
    headers: Object.fromEntries(
      vercel.headers[0].headers.map((h) => [h.key, h.value]),
    ),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "favicon.png",
        "apple-touch-icon.png",
        "pwa-192x192.png",
        "pwa-512x512.png",
      ],
      manifest: {
        name: "fitnessOS",
        short_name: "fitnessOS",
        description:
          "Workouts with a voice guide and camera, sleep, recovery and goals in one place.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait-primary",
        background_color: "#16234c",
        theme_color: "#0e1838",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        importScripts: ["push-sw.js"],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        globIgnores: ["**/vision_wasm_internal*"],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/privacy\.html/],
        runtimeCaching: [
          {
            // About 20 MB, so it is kept only after the squat check is first used
            urlPattern: /\/(?:assets\/vision_wasm_internal|pose\/).*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "pose-model",
              expiration: { maxEntries: 6 },
            },
          },
          {
            // Each 3D demo is kept after it is first opened
            urlPattern: /\/demo3d\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "demo-3d",
              expiration: { maxEntries: 150 },
            },
          },
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
            handler: "NetworkOnly",
          },
          {
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
});
