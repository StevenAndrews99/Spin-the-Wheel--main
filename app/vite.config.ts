import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// base "./" keeps every asset URL relative, so the built folder works from any
// static host or sub-path (and from a kiosk browser pointed at a plain URL).
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
});
