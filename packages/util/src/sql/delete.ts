import * as Logger from "../logger";
import { defineQueryWithOptions } from "../query-builder";
import {
  CommonOptions,
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  tableQueryHelpers,
} from "./util";

async function deleteInternal(
  options: CommonOptions,
  client: SQL,
  table: string,
): Promise<void> {
  const res = await client`
DELETE FROM ${sql(prefixedTableName(table, options))}
${constructWhere(options.wheres)}`;
  Logger.info(`Deleted ${res.count} rows from ${table}`);
}

export const deleteAll = defineQueryWithOptions(
  deleteInternal,
  tableQueryHelpers,
  2,
);
