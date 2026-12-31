import * as Logger from "../logger";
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

async function deleteInternal(
  options: CommonOptions,
  client: SQL,
  table: string,
  ...unexpected: never[]
): Promise<void> {
  if (unexpected.length) {
    throw new TypeError(
      "Sql.deleteAll no longer accepts trailing options; use chained helpers.",
    );
  }
  const res = await client`
DELETE FROM ${sql(prefixedTableName(table, options))}
${constructWhere(options.wheres)}`;
  Logger.info(`Deleted ${res.count} rows from ${table}`);
}

export const deleteAll = defineQuery(deleteInternal, {
  withTablePrefix,
  withWheres,
});
