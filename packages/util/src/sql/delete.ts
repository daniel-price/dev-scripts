import * as Logger from "../logger";
import { defineQuery } from "../query-builder";
import {
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  CommonOptions,
} from "./util";

export const deleteAllBuilder = defineQuery(deleteAll);

export async function deleteAll(
  client: SQL,
  table: string,
  options: CommonOptions = {},
): Promise<void> {
  const res = await client`
DELETE FROM ${sql(prefixedTableName(table, options))}
${constructWhere(options.wheres)}`;
  Logger.info(`Deleted ${res.count} rows from ${table}`);
}
