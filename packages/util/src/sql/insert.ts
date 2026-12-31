import { buildQuery } from "../query-builder";
import {
  CommonOptions,
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

type InsertOptions = CommonOptions;

const withs = { withTablePrefix, withWheres };

// oxlint-disable-next-line typescript/explicit-function-return-type
export function insert<T>(
  client: SQL,
  table: string,
  items: Array<T>,
  options: Partial<InsertOptions> = {},
) {
  return buildQuery(
    (opts) => insertInternal(client, table, items, opts),
    withs,
    options,
  );
}

async function insertInternal<T>(
  client: SQL,
  table: string,
  items: Array<T>,
  options: InsertOptions,
): Promise<void> {
  await client`
INSERT INTO ${sql(prefixedTableName(table, options))}
${sql(items)}`;
}
