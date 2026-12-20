import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { threeFiber } from "@threegpu/fiber/vite";

export default defineConfig({
  base: "./",
  plugins: [react(), threeFiber()],
});
