import * as Logger from "../logger";
import { defineQuery } from "../query-builder";
import {
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  CommonOptions,
} from "./util";

export const deleteAll = defineQuery(deleteAllInternal);

async function deleteAllInternal(
  options: CommonOptions,
  client: SQL,
  table: string,
): Promise<void> {
  const res = await client`
DELETE FROM ${sql(prefixedTableName(table, options))}
${constructWhere(options.wheres)}`;
  Logger.info(`Deleted ${res.count} rows from ${table}`);
}
