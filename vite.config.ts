import { writeFileSync } from "node:fs";
import { defineConfig } from "vite";

// The page. It is built into page/dist, and the Go program carries it inside
// (page/page.go). Nothing is inlined: the page may load scripts from its own
// address only.
export default defineConfig({
  root: "page",
  publicDir: false,
  build: { assetsInlineLimit: 0, target: "es2022", emptyOutDir: true },
  plugins: [
    {
      // go:embed needs one file there, also before the first build.
      name: "keep",
      closeBundle: () => writeFileSync("page/dist/.keep", ""),
    },
  ],
});
