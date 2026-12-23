module.exports = {
  transform: {
    "^.+\\.[jt]sx?$": [
      "@swc/jest",
      {
        jsc: {
          parser: { syntax: "typescript", decorators: true },
          target: "es2021",
        },
      },
    ],
  },
  testEnvironment: "node",
  moduleFileExtensions: ["js", "ts", "json"],
  testMatch: ["**/__tests__/**/*.unit.spec.[jt]s"],
  modulePathIgnorePatterns: ["dist/"],
  transformIgnorePatterns: [
    // meilisearch ships ES modules only. Bun nests packages under
    // node_modules/.bun, so the lookahead has to scan the whole path.
    "/node_modules/(?!(.*/node_modules/)?meilisearch/)",
  ],
}
