import {
  buildQuery,
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

export function update<T extends Record<string, unknown>>(
  client: SQL,
  table: string,
  set: T,
) {
  return buildQuery(async (options) => {
    const setClause = Object.entries(set)
      .map(([key, value]) => sql`${sql(key)} = ${value}`)
      .reduce((prev, curr) => sql`${prev}, ${curr}`);

    await client`
UPDATE ${sql(prefixedTableName(table, options))}
SET ${setClause}
${constructWhere(options.wheres)}`;
  }, { withTablePrefix, withWheres });
}
