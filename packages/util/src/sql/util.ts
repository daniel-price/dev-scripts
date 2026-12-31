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
    options: infer Options,
    ...args: infer Args
  ) => unknown
    ? (...args: Args) => Builder<Result, Helpers>
    : never;
};
export type ExtractOptions<T> = {
  [K in keyof T as K extends `with${infer Name}`
    ? Uncapitalize<Name>
    : never]?: T[K] extends (...args: never[]) => infer R
    ? R extends object
      ? R[Uncapitalize<K extends `with${infer Name}` ? Name : never> & keyof R]
      : never
    : never;
};

export function buildQuery<
  Helpers extends Record<string, (...args: never[]) => unknown>,
  Result,
>(
  run: (options: ExtractOptions<Helpers>) => Promise<Result>,
  helpers: Helpers & { then?: never },
  options: ExtractOptions<Helpers> = {},
): Builder<Result, Helpers> {
  const query: Record<string, unknown> & PromiseLike<Result> = {
    then: <TResult1 = Result, TResult2 = never>(
      onfulfilled?:
        | ((value: Result) => TResult1 | PromiseLike<TResult1>)
        | null,
      onrejected?:
        | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
        | null,
    ): PromiseLike<TResult1 | TResult2> =>
      run(options).then(onfulfilled, onrejected),
  };

  for (const [name, apply] of Object.entries(helpers)) {
    const helper = apply as (
      options: ExtractOptions<Helpers>,
      ...args: unknown[]
    ) => ExtractOptions<Helpers>;

    query[name] = (...args: unknown[]): Builder<Result, Helpers> =>
      buildQuery(run, helpers, helper(options, ...args));
  }

  return query as Builder<Result, Helpers>;
}

export type ParamsWithoutFirst<T> = T extends (
  first: never,
  ...args: infer Rest
) => unknown
  ? Rest
  : never;
