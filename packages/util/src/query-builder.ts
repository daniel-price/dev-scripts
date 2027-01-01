import * as R from "./runtypes";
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
  OptionHelpers<Options, OptionKeys<Options>>
>;

/**
 * Define a lazy operation with setters derived from a schema of optional fields.
 * Options are validated before each execution, including calls from JavaScript.
 */
export function defineQuery<
  Fields extends Record<string, R.Optional>,
  Args extends unknown[],
  Result,
>(
  run: (options: R.Static<R.Object<Fields>>, ...args: Args) => Promise<Result>,
  schema: R.Object<Fields>,
): (...args: Args) => OptionsBuilder<Result, R.Static<R.Object<Fields>>> {
  const validator = schema.exact();
  const validate = (
    options: Record<string, unknown>,
  ): R.Static<R.Object<Fields>> => {
    const result = validator.inspect(options, { parse: false });
    if (!result.success) throw new R.ValidationError(result);
    return result.value;
  };

  // A base query has no options, so all schema fields must be optional.
  validate({});
  const keys = Reflect.ownKeys(schema.fields).map((key) => {
    if (
      typeof key !== "string" ||
      !key ||
      key.charAt(0) !== key.charAt(0).toLowerCase()
    ) {
      throw new TypeError(
        "Query options must have lower-camel-case string keys",
      );
    }
    return key;
  });

  return (...args) => {
    const build = (
      options: Record<string, unknown>,
    ): OptionsBuilder<Result, R.Static<R.Object<Fields>>> => {
      const execute = async (): Promise<Result> =>
        run(validate(options), ...args);
      const query: PromiseLike<Result> = {
        then: (onfulfilled, onrejected) =>
          execute().then(onfulfilled, onrejected),
      };

      const setters = Object.fromEntries(
        keys.map((key) => [
          `with${key.charAt(0).toUpperCase()}${key.slice(1)}`,
          (
            value?: unknown,
          ): OptionsBuilder<Result, R.Static<R.Object<Fields>>> => {
            const next = { ...options, [key]: value };
            if (value === undefined) delete next[key];
            return build(next);
          },
        ]),
      );

      return Object.assign(query, setters) as OptionsBuilder<
        Result,
        R.Static<R.Object<Fields>>
      >;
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
