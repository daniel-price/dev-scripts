import { describe, expect, it } from "bun:test";

import {
  buildQuery,
  defineQuery,
  ExtractOptions,
  optionHelpers,
} from "./query-builder";
import * as R from "./runtypes";

const helpers = {
  withLimit: (
    options: { limit?: number },
    limit?: number,
  ): { limit?: number } => ({
    ...options,
    limit,
  }),
  withRange: (
    options: { range?: [number, number] },
    start: number,
    end: number,
  ): { range?: [number, number] } => ({
    ...options,
    range: [start, end],
  }),
};

describe("buildQuery", () => {
  it("defers execution and preserves independent chains", async () => {
    const calls: ExtractOptions<typeof helpers>[] = [];
    const base = buildQuery(async (options) => {
      calls.push(options);
      return options;
    }, helpers);
    const limited = base.withLimit(3);
    const ranged = limited.withRange(1, 4);

    expect(calls).toEqual([]);
    expect(await ranged).toEqual({ limit: 3, range: [1, 4] });
    expect(await limited).toEqual({ limit: 3 });
    expect(await base).toEqual({});
    expect(await limited.withLimit(5)).toEqual({ limit: 5 });
    expect(calls).toHaveLength(4);
  });

  it("accepts initial options and executes again on each await", async () => {
    let calls = 0;
    const query = buildQuery(
      async (options) => {
        calls++;
        return options.limit;
      },
      helpers,
      { limit: 7 },
    );

    expect(await query).toBe(7);
    expect(await query.then((limit) => (limit ?? 0) * 2)).toBe(14);
    expect(await query.withLimit()).toBeUndefined();
    expect(calls).toBe(3);
  });

  it("propagates execution errors", async () => {
    const error = new Error("operation failed");
    const query = buildQuery(async () => {
      throw error;
    }, helpers);

    await expect(Promise.resolve(query)).rejects.toBe(error);
    expect(await query.then(null, (reason) => reason)).toBe(error);
  });

  it("infers option, helper argument and result types", () => {
    const query = buildQuery(async (options) => options.limit, helpers);

    const _typechecks = (): void => {
      const result: PromiseLike<number | undefined> = query.withRange(1, 2);
      void result;
      // @ts-expect-error limit must be a number
      void query.withLimit("1");
      // @ts-expect-error range requires two arguments
      void query.withRange(1);
      // @ts-expect-error unknown helper
      void query.withPrefix("test");
      // @ts-expect-error then is reserved for PromiseLike
      void buildQuery(async () => 1, { then: () => ({}) });
    };
    void _typechecks;
  });
});

const limitSchema = R.Object({ limit: R.Number.optional() });
const rangeSchema = R.Object({ range: R.Tuple(R.Number, R.Number).optional() });
const readSchema = limitSchema.extend(rangeSchema.fields);
type LimitOptions = R.Static<typeof limitSchema>;
type RangeOptions = R.Static<typeof rangeSchema>;
type ReadOptions = R.Static<typeof readSchema>;

describe("defineQuery", () => {
  it("forwards arguments lazily, including optional and rest arguments", async () => {
    let calls = 0;
    const read = defineQuery(
      async (
        options: LimitOptions,
        prefix: string = "default",
        ...items: string[]
      ): Promise<string[]> => {
        calls++;
        return [prefix, ...items.slice(0, options.limit)];
      },
      limitSchema,
    );
    const query = read("prefix", "a", "b").withLimit(1);
    expect(calls).toBe(0);
    expect(await query).toEqual(["prefix", "a"]);
    expect(await read()).toEqual(["default"]);
    expect(calls).toBe(2);
  });

  it("preserves generic argument and result relationships", async () => {
    const direct = defineQuery(
      async <T>(_options: ReadOptions, item: T): Promise<T> => item,
      readSchema,
    );

    const text: string = await direct("a").withLimit(3);
    const value: number = await direct<number>(42).withRange([1, 2]);
    expect(text).toBe("a");
    expect(value).toBe(42);

    const _typechecks = (): void => {
      // @ts-expect-error the result is a number, not a string
      const invalidDirect: PromiseLike<string> = direct(42);
      void invalidDirect;
      // @ts-expect-error positional argument required
      void direct();
      // @ts-expect-error explicit generic argument must match
      void direct<string>(42);
    };
    void _typechecks;
  });

  it("derives only the options declared by each operation", async () => {
    const count = defineQuery(
      async (options: LimitOptions, values: string[]): Promise<number> => {
        const _typechecks = (): void => {
          // @ts-expect-error options infer only selected keys
          void options.range;
        };
        void _typechecks;
        return values.slice(0, options.limit).length;
      },
      limitSchema,
    );
    const range = defineQuery(
      async (
        options: RangeOptions,
        start: number,
        end: number,
      ): Promise<{ start: number; end: number; range?: [number, number] }> => ({
        start,
        end,
        range: options.range,
      }),
      rangeSchema,
    );

    expect(await count(["a", "b"]).withLimit(1)).toBe(1);
    expect(await range(3, 4).withRange([1, 2])).toEqual({
      start: 3,
      end: 4,
      range: [1, 2],
    });
    const _typechecks = (): void => {
      // @ts-expect-error count exposes only its declared option
      void count(["a"]).withRange([1, 2]);
      // @ts-expect-error range exposes only its declared option
      void range(3, 4).withLimit(1);
    };
    void _typechecks;
  });

  it("infers generic results while preserving lazy, independent chains", async () => {
    let calls = 0;
    const read = defineQuery(
      async <T>(options: LimitOptions, items: T[]): Promise<T[]> => {
        calls++;
        return items.slice(0, options.limit);
      },
      limitSchema,
    );
    const base = read([1, 2, 3]);
    const limited = base.withLimit(1);
    expect(calls).toBe(0);

    const numbers: number[] = await limited;
    const strings: string[] = await read<string>(["a", "b"]).withLimit(1);
    expect(numbers).toEqual([1]);
    expect(strings).toEqual(["a"]);
    expect(await base).toEqual([1, 2, 3]);
    expect(await limited.withLimit(2)).toEqual([1, 2]);
    expect(await limited.withLimit()).toEqual([1, 2, 3]);
    expect(calls).toBe(5);

    const _typechecks = (): void => {
      // @ts-expect-error result is a number array, not string array
      const invalid: PromiseLike<string[]> = base;
      void invalid;
      // @ts-expect-error explicit generic argument must match
      void read<string>([1]);
      // @ts-expect-error only declared options are available
      void base.withRange([1, 2]);
      // @ts-expect-error wrong option value type
      void base.withLimit("1");
      void defineQuery(
        async (_options: object): Promise<number> => 0,
        // @ts-expect-error required options cannot default to an empty object
        R.Object({ limit: R.Number }),
      );
      void defineQuery(
        // @ts-expect-error callback cannot override the schema's option type
        async (options: { limit?: string }): Promise<string | undefined> =>
          options.limit,
        limitSchema,
      );
    };
    void _typechecks;
  });

  it("propagates errors and supports then", async () => {
    const error = new Error("operation failed");
    const read = defineQuery(async (options: LimitOptions): Promise<number> => {
      if (options.limit === 0) throw error;
      return options.limit ?? 2;
    }, limitSchema);
    expect(await read().then((value) => value * 2)).toBe(4);
    await expect(Promise.resolve(read().withLimit(0))).rejects.toBe(error);
    expect(
      await read()
        .withLimit(0)
        .then(null, (reason) => reason),
    ).toBe(error);
  });

  it("exposes only schema-defined setters and validates options before execution", async () => {
    let calls = 0;
    const read = defineQuery(
      async (options: LimitOptions): Promise<LimitOptions> => {
        calls++;
        return options;
      },
      limitSchema,
    );
    const base = read();
    expect(Object.keys(base)).toContain("withLimit");
    expect(Reflect.get(base, "withUnknown")).toBeUndefined();

    // @ts-expect-error simulate an untyped JavaScript caller
    const invalid = base.withLimit("nope");
    await expect(Promise.resolve(invalid)).rejects.toThrow();
    expect(calls).toBe(0);
    expect(await base.withLimit(2)).toEqual({ limit: 2 });
    expect(await base.withLimit(2).withLimit()).toEqual({});
    expect(calls).toBe(2);
  });
});

describe("optionHelpers", () => {
  type Options = {
    limit?: number;
    format: "json" | "text";
    ignored?: boolean;
  };
  const generated = optionHelpers<Options>()("limit", "format");
  const allHelpers = { ...generated, withRange: helpers.withRange };

  it("generates chainable setters and supports custom helpers", async () => {
    const base = buildQuery(async (options) => options, allHelpers).withLimit(
      2,
    );
    const chain = base.withFormat("json").withRange(3, 4);
    expect(await chain).toEqual({ limit: 2, format: "json", range: [3, 4] });
    expect(await base).toEqual({ limit: 2 });
    expect(await chain.withLimit()).toEqual({
      limit: undefined,
      format: "json",
      range: [3, 4],
    });
  });

  it("types selected keys and optional/required setter arguments", () => {
    const query = buildQuery(async (options) => options, allHelpers);
    const _typechecks = (): void => {
      void query.withLimit();
      void query.withFormat("text");
      // @ts-expect-error format requires a value
      void query.withFormat();
      // @ts-expect-error format only accepts json or text
      void query.withFormat("xml");
      // @ts-expect-error key was not selected
      void query.withIgnored(true);
      // @ts-expect-error unknown option key
      void optionHelpers<Options>()("missing");
      // @ts-expect-error uppercase initial keys do not round trip through ExtractOptions
      void optionHelpers<{ Limit: number }>()("Limit");
    };
    void _typechecks;
  });
});

describe("defineQuery positional objects", () => {
  it("does not interpret positional objects as options", async () => {
    const read = defineQuery(
      async <T>(
        options: ReadOptions,
        item: T,
      ): Promise<{ item: T; options: ReadOptions }> => ({ item, options }),
      readSchema,
    );
    const item = { limit: 99 };

    expect(await read(item)).toEqual({ item, options: {} });
    expect(await read(item).withLimit(2).withRange([1, 4])).toEqual({
      item,
      options: { limit: 2, range: [1, 4] },
    });
    const result = await read<string>("file").withLimit(3);
    expect(result.item).toBe("file");

    const _typechecks = (): void => {
      // @ts-expect-error trailing options are not part of the signature
      void read(item, { limit: 2 });
      // @ts-expect-error preserve explicit generic inference
      void read<string>(item);
    };
    void _typechecks;
  });
});
