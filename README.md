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

Use `QueryBuilder.defineQuery` to turn an options-first async implementation
into a lazy, awaitable operation without repeating its arguments or result type.
Declare each operation’s supported helpers first and infer its options directly
in a non-generic inline implementation. Generic callbacks require an explicit
options annotation; derive it from the same helper map with `ExtractOptions`
so the options shape is not repeated.

```ts
import { QueryBuilder } from "@daniel-price/util";

type Options = { limit?: number };
const helpers = QueryBuilder.optionHelpers<Options>()("limit");

const count = QueryBuilder.defineQuery(
  helpers,
  async (options, items: string[]) => items.slice(0, options.limit).length,
);

const list = QueryBuilder.defineQuery(
  helpers,
  async <T>(
    options: QueryBuilder.ExtractOptions<typeof helpers>,
    items: T[],
  ): Promise<T[]> => items.slice(0, options.limit),
);
const result = await list(["a", "b", "c"]).withLimit(2); // string[]
```

Mix generated helpers with custom `withOptionName` functions that return a new
options object containing `optionName`. Optional option fields can be cleared
by calling their generated setter without an argument.

For generic implementations, `defineScopedQuery(helpers, options => run)`
also infers options without an annotation. The generic function returned by
the outer callback closes over those options, as used by SQL `select`.

Use `defineQuery(helpers, run)` for a standalone operation and
`buildQuery(run, helpers, initialOptions)` when you already have bound
positional arguments.

**Breaking change:** SQL `insert` and `deleteAll` no longer accept a trailing
options object. Set options through chained helpers instead, for example
`deleteAll(client, table).withTablePrefix("prefix").withWheres({ id: 1 })`.
Obsolete trailing arguments are rejected before a query is sent.

Chaining creates a new builder, and each await runs the operation again.
