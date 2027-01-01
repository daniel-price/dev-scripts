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

Type checking uses TypeScript 7. Oxlint checks types and thenables, including
lazy query builders. Oxfmt formats source and clipboard GraphQL.

Run the same checks as CI:

```sh
pnpm test
pnpm check-types
pnpm lint
pnpm check-format
pnpm check-dependencies
```

Run `pnpm format` to fix formatting.

## Error handling

- Handle only recognised errors when choosing a fallback; propagate unexpected
  failures to the caller.
- Log the original error when recovering from a failure, not just the input.
  Expected format-detection failures do not need logging.
- Log unrecoverable failures at the application boundary rather than logging
  and rethrowing at each layer.
- Intentional best-effort or batch recovery may catch broadly, but document
  why it is safe to continue and retain the original error in the log.
- Catch clauses must bind the error and use it. A local lint rule enforces
  the binding; unused bindings and empty or redundant catches are also
  checked. Exceptional cases require a documented, targeted lint suppression.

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
