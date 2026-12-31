import * as Logger from "../logger";
import { buildQuery } from "../query-builder";
import {
  CommonOptions,
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

type DeleteOptions = CommonOptions;

const withs = { withTablePrefix, withWheres };

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export function deleteAll(
  client: SQL,
  table: string,
  options: Partial<DeleteOptions> = {},
) {
  return buildQuery(
    (opts) => deleteInternal(client, table, opts),
    withs,
    options,
  );
}

async function deleteInternal(
  client: SQL,
  table: string,
  options: DeleteOptions,
): Promise<void> {
  const res = await client`
DELETE FROM ${sql(prefixedTableName(table, options))}
${constructWhere(options.wheres)}`;
  Logger.info(`Deleted ${res.count} rows from ${table}`);
}
