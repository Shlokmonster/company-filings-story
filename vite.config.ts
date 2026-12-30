import { gzipSync } from "node:zlib"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { build, type HtmlTagDescriptor, type Plugin } from "vite"
import { defineConfig } from "vitest/config"

// Netlify tells the build where the page will live. A shared link needs the whole address of its picture
process.env.VITE_SITE ??= process.env.URL ?? ""

/** Puts the loader's script inside index.html, so that it shows before any other file has arrived. */
function insideThePage(): Plugin {
  return {
    name: "loader-inside-the-page",
    async transformIndexHtml(html) {
      const made = await build({
        configFile: false,
        logLevel: "silent",
        build: {
          write: false,
          modulePreload: false,
          rollupOptions: { input: "src/loader/loader.ts", output: { format: "iife" } },
        },
      })
      const [first] = Array.isArray(made) ? made : [made]
      if (!("output" in first)) throw new Error("The loader was not built")
      const script = `<script>${first.output[0].code.trim()}</script>`
      return html.replace("<!-- loader script -->", () => script)
    },
  }
}

/**
 * Lists every file that the story needs in the page itself, with its size.
 * The browser can then fetch them all at once, and the loader knows how much has really arrived.
 */
function listFiles(): Plugin {
  return {
    name: "list-files",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, { bundle }) {
        const tags: HtmlTagDescriptor[] = []
        const add = (href: string, size: number, attrs: Record<string, string>) =>
          tags.push({
            tag: "link",
            injectTo: "head",
            attrs: { ...attrs, href, crossorigin: true, "data-size": String(size) },
          })
        for (const file of Object.values(bundle ?? {})) {
          const href = `/${file.fileName}`
          if (file.type === "chunk") {
            // the 3D book is only fetched on computers that can show it, and the loader decides that
            if (!file.isEntry) add(href, gzipSync(file.code).length, { "data-for": "book" })
          } else if (href.endsWith(".css")) {
            add(href, gzipSync(file.source).length, { rel: "preload", as: "style" })
          } else if (href.endsWith(".woff2")) {
            add(href, file.source.length, { rel: "preload", as: "font", type: "font/woff2" })
          }
        }
        return { html, tags }
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), insideThePage(), listFiles()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: { chunkSizeWarningLimit: 700 },
  test: { include: ["src/**/*.test.ts"] },
})
