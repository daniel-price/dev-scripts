import { SQL, sql } from "bun";

import * as R from "../runtypes";

export { SQL, sql };

export type Wheres = Record<string, unknown>;

export type CommonOptions = {
  tablePrefix?: string;
  wheres?: Wheres;
};

export const defaultRowRuntype: R.Runtype.Core<Record<string, unknown>> =
  R.Record(R.String, R.Unknown);

export function prefixedTableName(
  table: string,
  options: CommonOptions,
): string {
  return `${options.tablePrefix ? `${options.tablePrefix}_` : ""}${table}`;
}

export function constructWhere(wheres?: Wheres): Bun.SQLQuery {
  const whereEntries = Object.entries(wheres || {});

  return whereEntries.length
    ? sql`WHERE ${whereEntries
        .map(([key, value]) => sql`${sql(key)} = ${value}`)
        .reduce((prev, curr, idx) =>
          idx === 0 ? curr : sql`${prev} AND ${curr}`,
        )}`
    : sql``;
}

export function withWheres<T extends { wheres?: Wheres }>(
  args: T,
  wheres?: Wheres,
): T & { wheres?: Wheres } {
  return { ...args, wheres };
}

export function withTablePrefix<T extends { tablePrefix?: string }>(
  args: T,
  tablePrefix?: string,
): T & { tablePrefix?: string } {
  return { ...args, tablePrefix };
}

type Builder<Result, Helpers> = PromiseLike<Result> & {
  [K in keyof Helpers]: Helpers[K] extends (
    options: any,
    ...args: infer Args
  ) => any
    ? (...args: Args) => Builder<Result, Helpers>
    : never;
};

export function buildQuery<
  Helpers extends Record<string, (options: any, ...args: any[]) => any>,
  Result,
  Options = Helpers extends Record<
    string,
    (options: infer O, ...args: any[]) => any
  >
    ? O
    : never,
>(
  run: (options: Options) => Promise<Result>,
  helpers: Helpers & { then?: never },
  options = {} as Options,
): Builder<Result, Helpers> {
  const query: any = {
    then: (onfulfilled: any, onrejected: any) =>
      run(options).then(onfulfilled, onrejected),
  };

  for (const [name, apply] of Object.entries(helpers)) {
    query[name] = (...args: any[]) =>
      buildQuery(run, helpers, (apply as any)(options, ...args));
  }

  return query;
}
