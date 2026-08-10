import { defineConfig } from "vite";
import restart from "vite-plugin-restart";

export default defineConfig({
  root: "./src",
  publicDir: "../public",
  server: {
    host: true,
    port: 3000,
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    sourcemap: true,
  },
  plugins: [
    restart({ restart: ["../public/**"] }),
  ],
});
