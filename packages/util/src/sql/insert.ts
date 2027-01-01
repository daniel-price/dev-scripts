import { defineQuery } from "../query-builder";
import { prefixedTableName, SQL, sql, CommonOptions } from "./util";

export const insert = defineQuery(insertInternal);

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
