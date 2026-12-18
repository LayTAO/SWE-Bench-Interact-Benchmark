import { defineConfig } from "@playwright/test"
import { fileURLToPath } from "node:url"

export default defineConfig({
    testDir: fileURLToPath(new URL(".", import.meta.url)),
    workers: 1,
    retries: 0,
    use: { browserName: "chromium", headless: true },
})
