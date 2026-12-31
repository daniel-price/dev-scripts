# Dev Scripts

Reusable Bun/TypeScript utilities and scripts.

## Getting started

Install the pinned Node.js, pnpm and Bun toolchain with [mise](https://mise.jdx.dev/),
then install dependencies from the committed `pnpm-lock.yaml`:

```sh
mise install
pnpm install --frozen-lockfile
```

The versions in `mise.toml` are used locally and in CI. With mise shell
activation enabled, `pnpm` and `bun` automatically use those versions;
otherwise run commands through `mise exec -- <command>`.

Run the general scripts:

```sh
bun run packages/scripts/index.ts
```

Type checking uses the native TypeScript 7 compiler (`@typescript/native`).
TypeScript 6 stays installed as `typescript` for the ESLint compiler API;
it exposes `tsc6`, so `tsc` continues to run TypeScript 7. Keep both versions
pinned until ESLint's TypeScript 7 integration is stable.

Run tests, type checking and linting:

```sh
pnpm test
pnpm check-types
pnpm lint
```

## Packages

| Package                 | Purpose                                                                           |
| ----------------------- | --------------------------------------------------------------------------------- |
| `@daniel-price/util`    | Shared utilities                                                                  |
| `@daniel-price/aws`     | AWS helpers (depends on `@daniel-price/util`)                                     |
| `@daniel-price/scripts` | General-purpose scripts (depends on `@daniel-price/util` and `@daniel-price/aws`) |

Internal dependencies use `workspace:*`. Locally, pnpm links package source
directories. When packages are packed or published, pnpm converts these
references into versioned dependencies.

**Private or work-specific packages belong in a separate repository.** This
repository deliberately does not include private workspace packages or their
dependency graph in its lockfile.

See [Using dev-scripts from a private workspace](docs/versioned-private-consumers.md)
for local pnpm links, a two-checkout CI setup and optional registry releases.
Local links pick up source edits on the next Bun run without publishing.

## Chainable operations

`QueryBuilder.buildQuery` creates a lazy, awaitable operation with typed,
chainable option helpers. It is independent of SQL, so it can also be used
for file operations, AWS requests and other async work.

```ts
import { QueryBuilder } from "@daniel-price/util";

const withLimit = (options: { limit?: number }, limit: number) => ({
  ...options,
  limit,
});

const list = (items: string[]) =>
  QueryBuilder.buildQuery(async (options) => items.slice(0, options.limit), {
    withLimit,
  });

const result = await list(["a", "b", "c"]).withLimit(2); // ["a", "b"]
```

Helpers named `withOptionName` return a new options object containing
`optionName`. Chaining does not mutate the previous builder, and each
await runs the operation again.
