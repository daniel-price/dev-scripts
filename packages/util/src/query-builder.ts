type HelpersMap = Record<string, (...args: never[]) => unknown>;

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
export function buildQuery<Helpers extends HelpersMap, Result>(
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

type QueryFactory<Helpers extends HelpersMap> = <
  Args extends unknown[],
  Result,
>(
  run: (options: ExtractOptions<Helpers>, ...args: Args) => Promise<Result>,
) => (...args: Args) => Builder<Result, Helpers>;

/** Define a lazy operation from an options-first implementation. */
export function defineQuery<
  Helpers extends HelpersMap,
  Args extends unknown[],
  Result,
>(
  run: (
    options: NoInfer<ExtractOptions<Helpers>>,
    ...args: Args
  ) => Promise<Result>,
  helpers: Helpers & { then?: never },
): (...args: Args) => Builder<Result, Helpers> {
  return (...args) => buildQuery((options) => run(options, ...args), helpers);
}

/** Bind shared helpers once, then define multiple operations with them. */
export function createQueryFactory<Helpers extends HelpersMap>(
  helpers: Helpers & { then?: never },
): QueryFactory<Helpers> {
  return (run) => defineQuery(run, helpers);
}

type OptionKeys<Options> = {
  [K in keyof Options & string]: K extends ""
    ? never
    : K extends Uncapitalize<K>
      ? K
      : never;
}[keyof Options & string];

type OptionHelpers<Options extends object, Keys extends OptionKeys<Options>> = {
  [K in Keys as `with${Capitalize<K>}`]-?: (
    options: Partial<Options>,
    ...args: Record<never, never> extends Pick<Options, K>
      ? [value?: Options[K]]
      : [value: Options[K]]
  ) => Partial<Options> & Pick<Options, K>;
};

/** Generate immutable setters for selected, lower-camel-case option keys. */
export function optionHelpers<Options extends object>(): <
  Keys extends OptionKeys<Options>,
>(
  ...keys: Keys[]
) => OptionHelpers<Options, Keys> {
  return (...keys) =>
    Object.fromEntries(
      keys.map((key) => [
        `with${key.charAt(0).toUpperCase()}${key.slice(1)}`,
        (
          options: Partial<Options>,
          value: Options[typeof key],
        ): Partial<Options> => ({
          ...options,
          [key]: value,
        }),
      ]),
    ) as unknown as OptionHelpers<Options, (typeof keys)[number]>;
}

/**
 * Compatibility adapter for operations with a trailing initial options object.
 * Use with fixed-arity implementations. Supply the number of positional slots
 * explicitly; callers must pass all slots (undefined for optional ones).
 */
export function defineQueryWithOptions<
  Helpers extends HelpersMap,
  Args extends unknown[],
  Result,
>(
  run: (
    options: NoInfer<ExtractOptions<Helpers>>,
    ...args: Args
  ) => Promise<Result>,
  helpers: Helpers & { then?: never },
  argumentCount: Args["length"],
): (
  ...args: [...Args, options?: ExtractOptions<Helpers>]
) => Builder<Result, Helpers> {
  return (...args) => {
    const positional = args.slice(0, argumentCount) as Args;
    const options = args[argumentCount] as ExtractOptions<Helpers> | undefined;
    return buildQuery((opts) => run(opts, ...positional), helpers, options);
  };
}
