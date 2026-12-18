import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const subject = process.env.MOTION_SUBJECT_DIR || "/subject"
const oracle = dirname(fileURLToPath(import.meta.url))
const fromSubject = (path: string) => resolve(subject, "packages", path)
const fromOracle = (path: string) => resolve(oracle, "node_modules", path)

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: [
            { find: "subject-animate", replacement: fromSubject("framer-motion/src/animation/animate/index.ts") },
            { find: "subject-motion", replacement: fromSubject("framer-motion/src/render/components/motion/proxy.ts") },
            { find: "subject-complex", replacement: fromSubject("motion-dom/src/value/types/complex/index.ts") },
            { find: /^motion-dom$/, replacement: fromSubject("motion-dom/src/index.ts") },
            { find: /^motion-utils$/, replacement: fromSubject("motion-utils/src/index.ts") },
            { find: /^react$/, replacement: fromOracle("react") },
            { find: /^react\/jsx-runtime$/, replacement: fromOracle("react/jsx-runtime.js") },
            { find: /^react\/jsx-dev-runtime$/, replacement: fromOracle("react/jsx-dev-runtime.js") },
            { find: /^react-dom$/, replacement: fromOracle("react-dom") },
            { find: /^react-dom\/client$/, replacement: fromOracle("react-dom/client.js") },
        ],
    },
    server: { fs: { allow: [subject, oracle] } },
})
