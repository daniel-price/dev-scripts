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

Use `QueryBuilder.defineQuery(run)` to turn an options-first async function
into a lazy, chainable query. Setters are inferred from optional, lower-camel-case
properties on the first parameter, without a separate helper map.

```ts
import { QueryBuilder } from "@daniel-price/util";

type Options = { limit?: number };
async function listInternal<T>(options: Options, items: T[]): Promise<T[]> {
  return items.slice(0, options.limit);
}
const list = QueryBuilder.defineQuery(listInternal);
const result = await list(["a", "b", "c"]).withLimit(2); // string[]
```

The proxy creates setters on property access; they are not enumerable. TypeScript
checks their names and values but untyped callers can set arbitrary option keys.
Call a setter without a value to clear an optional field.

For custom helpers, use `buildQuery(run, helpers, initialOptions)` and optionally
`optionHelpers<Options>()(...keys)` to generate selected setters.

**Breaking change:** SQL `insert` and `deleteAll` no longer accept a trailing
options object. Set options through chained helpers instead, for example
`deleteAll(client, table).withTablePrefix("prefix").withWheres({ id: 1 })`.
Old positional options are compile-time errors. Untyped callers must migrate
before upgrading: JavaScript ignores extra arguments at runtime, including
obsolete delete filters.

Chaining creates a new builder, and each await runs the operation again.
