# serde-nuan5-json (TypeScript)

TypeScript implementation of the nuan5json extended JSON format.

> This package is currently a project scaffold. Its public serialization and
> deserialization API has not been implemented yet, so it is not ready to
> publish as a usable release.

## Requirements

- Node.js 20 or newer
- pnpm 11

## Development

```sh
pnpm install
pnpm dev
```

Run the full verification suite before committing or publishing:

```sh
pnpm check
```

Useful individual commands:

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm test:coverage
pnpm build
pnpm check:package
```

## Package layout

```text
src/index.ts       Public entry point
test/              Unit and protocol compatibility tests
dist/              Generated ESM, CommonJS, and declaration files
```

Only `dist/` is included in the published package. `pnpm build` must run before
packing, and `prepublishOnly` runs the complete validation automatically.

## API direction

The first usable release should define:

- a typed representation for nuan5json values;
- serialization from typed JavaScript values;
- deserialization to typed values;
- explicit handling of sparse maps, the adaptive array threshold, and empty
  values;
- stable error types and messages suitable for assertions.

Protocol behavior should be covered by shared fixtures that can also be used by
the Rust implementation. This keeps the two languages aligned.

## Release checklist

1. Confirm the npm package name and repository metadata.
2. Implement and document the public API.
3. Add fixtures for every supported nuan5json construct and invalid input.
4. Test from both an ESM and a CommonJS consumer project.
5. Run `pnpm check`.
6. Inspect the package contents with `pnpm pack --dry-run`.
7. Publish with npm provenance enabled through CI/trusted publishing.
