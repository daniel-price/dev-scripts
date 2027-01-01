import * as Logger from "../logger";
import { defineQuery } from "../query-builder";
import {
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  CommonOptions,
  commonOptionsSchema,
} from "./util";

export const deleteAll = defineQuery(deleteAllInternal, commonOptionsSchema);

async function deleteAllInternal(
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
