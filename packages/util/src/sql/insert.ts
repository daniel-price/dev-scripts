import { defineQuery } from "../query-builder";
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
  ...unexpected: never[]
): Promise<void> {
  if (unexpected.length) {
    throw new TypeError(
      "Sql.insert no longer accepts trailing options; use chained helpers.",
    );
  }
  await client`
INSERT INTO ${sql(prefixedTableName(table, options))}
${sql(items)}`;
}

export const insert = defineQuery(insertInternal, {
  withTablePrefix,
  withWheres,
});
