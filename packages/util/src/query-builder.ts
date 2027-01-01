import { Prettify } from "./types";

type HelpersMap = Record<string, (...args: never[]) => unknown>;

type Builder<Result, Helpers> = Prettify<
  PromiseLike<Result> & {
    [K in keyof Helpers]: Helpers[K] extends (
      options: never,
      ...args: infer Args
    ) => unknown
      ? (...args: Args) => Builder<Result, Helpers>
      : never;
  }
>;
export type ExtractOptions<T> = Prettify<{
  [
    K in keyof T as K extends `with${infer Name}` ? Uncapitalize<Name> : never
  ]?: T[K] extends (...args: never[]) => infer R
    ? R extends object
      ? R[Uncapitalize<K extends `with${infer Name}` ? Name : never> & keyof R]
      : never
    : never;
}>;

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

type OptionsBuilder<Result, Options extends object> = Builder<
  Result,
  OptionHelpers<Partial<Options>, OptionKeys<Partial<Options>>>
>;

// A final options argument can only be appended safely after a fixed tuple.
type FixedArgs<Args extends unknown[]> = number extends Args["length"]
  ? never
  : Args extends Required<Args>
    ? Args
    : never;

/**
 * Define a lazy operation with setters derived from its final options parameter.
 * Positional arguments must be required and fixed-length; otherwise the
 * returned builder is not callable. The options must have no required fields.
 * Setter names and values are checked by TypeScript, not at runtime.
 */
export function defineQuery<
  Options extends object,
  Args extends unknown[],
  Result,
>(
  run: (...args: [...Args, options: Partial<Options>]) => Promise<Result>,
): (...args: FixedArgs<Args>) => OptionsBuilder<Result, Options> {
  return (...args: Args) => {
    const build = (
      options: Partial<Options>,
    ): OptionsBuilder<Result, Options> => {
      const query: PromiseLike<Result> = {
        then: (onfulfilled, onrejected) =>
          run(...args, options).then(onfulfilled, onrejected),
      };

      return new Proxy(query, {
        get(target, key, receiver): unknown {
          if (
            typeof key === "string" &&
            key.startsWith("with") &&
            key.length > 4
          ) {
            const suffix = key.slice(4);
            const optionKey = suffix.charAt(0).toLowerCase() + suffix.slice(1);
            if (
              suffix ===
              optionKey.charAt(0).toUpperCase() + optionKey.slice(1)
            ) {
              return (value?: unknown): OptionsBuilder<Result, Options> =>
                build({ ...options, [optionKey]: value });
            }
          }
          return Reflect.get(target, key, receiver);
        },
      }) as OptionsBuilder<Result, Options>;
    };

    return build({});
  };
}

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
