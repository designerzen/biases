import { cp } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { defineConfig } from "vite"

const projectRoot = path.dirname(fileURLToPath(import.meta.url))
const sourceFolders = new Set(["source", "source21"])

function copyRuntimeData(sourceRoot, outputRoot) {
  return {
    name: "copy-runtime-data",
    apply: "build",
    async closeBundle() {
      await cp(
        path.join(sourceRoot, "data"),
        path.join(outputRoot, "data"),
        { recursive: true },
      )
    },
  }
}

export default defineConfig(({ mode }) => {
  const sourceFolder = sourceFolders.has(mode) ? mode : "source"
  const root = path.join(projectRoot, sourceFolder)
  const outDir = path.join(projectRoot, "dist")

  return {
    root,
    base: "./",
    publicDir: false,
    optimizeDeps: {
      entries: [path.join(root, "index.html")],
    },
    plugins: [copyRuntimeData(root, outDir)],
    build: {
      outDir,
      emptyOutDir: true,
    },
    preview: {
      port: 4173,
    },
    server: {
      port: 5173,
    },
  }
})
