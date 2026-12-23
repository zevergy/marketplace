import path from "node:path"
import { fileURLToPath } from "node:url"

import { defineConfig } from "vitest/config"

const root = path.dirname(fileURLToPath(import.meta.url))

const project = (name, include = ["src/**/*.spec.{ts,tsx}"]) => {
  const dir = path.join(root, "packages", name)
  const src = path.join(dir, "src")

  return {
    resolve: {
      alias: [
        { find: /^@\//, replacement: `${src}/` },
        {
          find: /^@(components|hooks|lib|pages|providers|assets)\//,
          replacement: `${src}/$1/`,
        },
      ],
    },
    test: { name, root: dir, include, environment: "node" },
  }
}

export default defineConfig({
  test: {
    projects: [
      project("admin"),
      project("vendor"),
      project("client"),
      project("dashboard-sdk"),
      project("dashboard-shared"),
      project("registry", ["src/messaging/__tests__/unit/**/*.spec.ts"]),
      {
        test: {
          name: "validation",
          root: path.join(root, "scripts/validation"),
          include: ["__tests__/**/*.spec.mjs"],
          environment: "node",
        },
      },
    ],
  },
})
