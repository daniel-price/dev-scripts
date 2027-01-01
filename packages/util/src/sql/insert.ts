import { defineQuery } from "../query-builder";
import {
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

export const insert = defineQuery(
  { withTablePrefix, withWheres },
  (options) =>
    async <T>(
      client: SQL,
      table: string,
      items: Array<T>,
      ...unexpected: never[]
    ): Promise<void> => {
      if (unexpected.length) {
        throw new TypeError(
          "Sql.insert no longer accepts trailing options; use chained helpers.",
        );
      }
      await client`
INSERT INTO ${sql(prefixedTableName(table, options))}
${sql(items)}`;
    },
);
