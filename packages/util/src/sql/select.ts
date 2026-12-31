import { buildQuery, ExtractOptions } from "../query-builder";
import * as R from "../runtypes";
import {
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

type SelectResult<T> = {
  records: T[];
  count: number;
  affectedRows: number | null;
  lastInsertRowid: number | null;
};

type SelectArgs<T> = [client: SQL, table: string, runtype: R.Runtype.Core<T>];

const withs = { withTablePrefix, withWheres };

async function selectInternal<T>(
  options: ExtractOptions<typeof withs>,
  ...args: SelectArgs<T>
): Promise<SelectResult<T>> {
  const [client, table, runtype] = args;
  const rawResult: unknown = await client`
SELECT *
FROM ${sql(prefixedTableName(table, options))}
${constructWhere(options.wheres)}
`;

  const isExpectedShape =
    rawResult &&
    Array.isArray(rawResult) &&
    "count" in rawResult &&
    "affectedRows" in rawResult &&
    "lastInsertRowid" in rawResult;

  if (!isExpectedShape) {
    throw new Error(`Unexpected result shape from database query`, {
      cause: rawResult,
    });
  }

  const result = {
    records: Array.from(rawResult),
    count: rawResult.count,
    affectedRows: rawResult.affectedRows,
    lastInsertRowid: rawResult.lastInsertRowid,
  };

  return R.assertType(
    R.Object({
      records: R.Array(runtype),
      count: R.Number,
      affectedRows: R.Nullable(R.Number),
      lastInsertRowid: R.Nullable(R.Number),
    }),
    result,
  );
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export const select = <T>(...args: SelectArgs<T>) =>
  buildQuery((options) => selectInternal(options, ...args), withs);
