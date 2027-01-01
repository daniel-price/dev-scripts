import { defineQuery } from "../query-builder";
import { prefixedTableName, SQL, sql, CommonOptions } from "./util";

export const insertBuilder = defineQuery(insert);

export async function insert<T>(
  client: SQL,
  table: string,
  items: Array<T>,
  options: CommonOptions = {},
): Promise<void> {
  await client`
INSERT INTO ${sql(prefixedTableName(table, options))}
${sql(items)}`;
}
