import { defineQuery } from "../query-builder";
import {
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

export const update = defineQuery(
  { withTablePrefix, withWheres },
  (options) =>
    async (
      client: SQL,
      table: string,
      set: Record<string, unknown>,
    ): Promise<void> => {
      const setClause = Object.entries(set)
        .map(([key, value]) => sql`${sql(key)} = ${value}`)
        .reduce((prev, curr) => sql`${prev}, ${curr}`);

      await client`
UPDATE ${sql(prefixedTableName(table, options))}
SET ${setClause}
${constructWhere(options.wheres)}`;
    },
);
