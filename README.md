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

Use `QueryBuilder.defineQuery(run)` to turn an options-last async function
into a lazy, chainable query. Setters are inferred from optional, lower-camel-case
properties on the final parameter, without a separate helper map. All preceding
positional parameters must be required and fixed-length; group variable inputs
into arrays and put optional behavior in the options object.

```ts
import { QueryBuilder } from "@daniel-price/util";

type Options = { limit?: number };
async function list<T>(items: T[], options: Options = {}): Promise<T[]> {
  return items.slice(0, options.limit);
}
const listBuilder = QueryBuilder.defineQuery(list);
const direct = await list(["a", "b", "c"], { limit: 2 });
const chained = await listBuilder(["a", "b", "c"]).withLimit(2);
```

The proxy creates setters on property access; they are not enumerable. TypeScript
checks their names and values but untyped callers can set arbitrary option keys.
Call a setter without a value to clear an optional field.

For custom helpers, use `buildQuery(run, helpers, initialOptions)` and optionally
`optionHelpers<Options>()(...keys)` to generate selected setters.

**Breaking change:** the SQL functions `select`, `insert`, `update` and
`deleteAll` are now direct async functions accepting a final optional options
object. Use their `Builder`-suffixed exports for lazy, chainable operations:

```ts
await Sql.deleteAll(client, table, {
  tablePrefix: "prefix",
  wheres: { id: 1 },
});
await Sql.deleteAllBuilder(client, table)
  .withTablePrefix("prefix")
  .withWheres({ id: 1 });
```

Do not pass trailing options to a builder: TypeScript rejects it, but
JavaScript callers must be migrated before upgrading.

Chaining creates a new builder, and each await runs the operation again.
