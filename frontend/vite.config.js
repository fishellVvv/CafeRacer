import process from "node:process";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const origin = loadEnv(mode, process.cwd(), "VITE_").VITE_PUBLIC_ORIGIN;
  let imageUrl = "/images/brand/caferacer-social-preview.png";
  if (origin) {
    const url = new URL(origin);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      throw new Error("VITE_PUBLIC_ORIGIN debe ser un origen HTTP(S) sin ruta ni credenciales.");
    }
    imageUrl = new URL(imageUrl, url.origin).href;
  }
  return {
    plugins: [react(), { name: "social-image-url", transformIndexHtml: html => html.replaceAll("%SOCIAL_IMAGE_URL%", imageUrl) }],
    test: {
      environment: "jsdom",
      environmentOptions: { jsdom: { url: "http://localhost:5173" } },
      setupFiles: ["./tests/setup.js"],
      include: ["src/**/*.test.{js,jsx}", "tests/integration/**/*.test.jsx"],
    },
    server: {
      proxy: {
        "/api": "http://localhost:3000",
      },
    },
  };
});
