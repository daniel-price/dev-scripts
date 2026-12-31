import { defineQueryWithOptions } from "../query-builder";
import {
  CommonOptions,
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

async function insertInternal<T>(
  options: CommonOptions,
  client: SQL,
  table: string,
  items: Array<T>,
): Promise<void> {
  await client`
INSERT INTO ${sql(prefixedTableName(table, options))}
${sql(items)}`;
}

export const insert = defineQueryWithOptions(
  insertInternal,
  { withTablePrefix, withWheres },
  3,
);
