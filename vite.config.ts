/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import dts from "vite-plugin-dts";
import path from "node:path";
import { playwright } from "@vitest/browser-playwright";
import react from "@vitejs/plugin-react";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";

const dirname = typeof __dirname !== "undefined"
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
    plugins: [
        react(),
        dts({
            insertTypesEntry: true,
            rollupTypes: true,
            tsconfigPath: "./tsconfig.app.json",
        }),
    ],
    test: {
        projects: [{
            extends: true,
            plugins: [
                storybookTest({
                    configDir: path.join(dirname, ".storybook"),
                })],
            test: {
                name: "storybook",
                browser: {
                    enabled: true,
                    headless: true,
                    provider: playwright({}),
                    instances: [{
                        browser: "chromium",
                    }],
                },
                setupFiles: [".storybook/vitest.setup.ts"],
            }
        }]
    },
    build: {
        lib: {
            entry: "src/index.ts",
            name: "useResizableColumns",
            fileName: "index",
            formats: ["es"]
        },
        rollupOptions: {
            external: ["react"],
            output: {
                globals: {
                    react: "React",
                },
            },
        },
        sourcemap: true,
    },
});