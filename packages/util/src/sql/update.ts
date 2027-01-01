import { defineQuery } from "../query-builder";
import {
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  CommonOptions,
} from "./util";

export const updateBuilder = defineQuery(update);

export async function update(
  client: SQL,
  table: string,
  set: Record<string, unknown>,
  options: CommonOptions = {},
): Promise<void> {
  const setClause = Object.entries(set)
    .map(([key, value]) => sql`${sql(key)} = ${value}`)
    .reduce((prev, curr) => sql`${prev}, ${curr}`);

  await client`
UPDATE ${sql(prefixedTableName(table, options))}
SET ${setClause}
${constructWhere(options.wheres)}`;
}
