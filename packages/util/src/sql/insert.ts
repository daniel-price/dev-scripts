import { defineQuery, ExtractOptions } from "../query-builder";
import {
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

const helpers = { withTablePrefix, withWheres };

export const insert = defineQuery(
  helpers,
  async <T>(
    options: ExtractOptions<typeof helpers>,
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
