
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/fintrack/",

  plugins: [
    react(),

    VitePWA({
      registerType: "prompt",
      injectRegister: null,

      includeAssets: [
        "icons/icon.svg",
        "icons/apple-touch-icon.png",
      ],

      manifest: {
        id: "./",
        name: "FinTrack - Personal Finance",
        short_name: "FinTrack",
        description: "Private, offline personal finance manager",

        theme_color: "#0b101a",
        background_color: "#0b101a",

        display: "standalone",
        orientation: "portrait-primary",

        scope: "./",
        start_url: "./",
        lang: "en-IN",

        categories: [
          "finance",
          "productivity",
          "utilities",
        ],

        icons: [
          {
            src: "icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },

      workbox: {
        globPatterns: [
          "**/*.{js,css,html,ico,png,svg,woff2}",
        ],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        navigateFallback: "index.html",
      },

      devOptions: {
        enabled: false,
      },
    }),
  ],
});
