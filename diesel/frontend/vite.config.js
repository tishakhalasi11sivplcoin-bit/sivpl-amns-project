import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
    dedupe: ["react", "react-dom"],
  },
  server: {
    port: 5175,
    proxy: {
      // Backend port. Override with VITE_API_PORT in .env if needed.
      "/api": {
        target: `http://localhost:${process.env.VITE_API_PORT || 8083}`,
        changeOrigin: true,
      },
    },
  },
});
