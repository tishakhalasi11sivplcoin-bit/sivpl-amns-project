import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5177,
    proxy: {
      // MIS backend. Override with VITE_API_PORT in .env if needed.
      "/api": {
        target: `http://localhost:${process.env.VITE_API_PORT || 8085}`,
        changeOrigin: true,
      },
    },
  },
});
