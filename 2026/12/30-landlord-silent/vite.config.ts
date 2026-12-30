import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Put the font inside the CSS so the demo has no separate files to load.
  build: { assetsInlineLimit: 200_000 },
});
