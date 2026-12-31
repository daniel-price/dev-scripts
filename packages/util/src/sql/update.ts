import { defineQuery } from "../query-builder";
import {
  CommonOptions,
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

async function updateInternal(
  options: CommonOptions,
  client: SQL,
  table: string,
  set: Record<string, unknown>,
): Promise<void> {
  const setClause = Object.entries(set)
    .map(([key, value]) => sql`${sql(key)} = ${value}`)
    .reduce((prev, curr) => sql`${prev}, ${curr}`);

  await client`
UPDATE ${sql(prefixedTableName(table, options))}
SET ${setClause}
${constructWhere(options.wheres)}`;
}

export const update = defineQuery(updateInternal, {
  withTablePrefix,
  withWheres,
});
