type Builder<Result, Helpers> = PromiseLike<Result> & {
  [K in keyof Helpers]: Helpers[K] extends (
    options: never,
    ...args: infer Args
  ) => unknown
    ? (...args: Args) => Builder<Result, Helpers>
    : never;
};
export type ExtractOptions<T> = {
  [
    K in keyof T as K extends `with${infer Name}` ? Uncapitalize<Name> : never
  ]?: T[K] extends (...args: never[]) => infer R
    ? R extends object
      ? R[Uncapitalize<K extends `with${infer Name}` ? Name : never> & keyof R]
      : never
    : never;
};

/**
 * Builds a lazy, awaitable operation with chainable option helpers.
 *
 * Name helpers `withOptionName` and return a new options object containing
 * the corresponding `optionName` property. Each helper creates a new builder;
 * the operation runs on every await (or call to then).
 */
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
