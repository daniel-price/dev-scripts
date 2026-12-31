import { describe, expect, it } from "bun:test";

import { buildQuery, ExtractOptions } from "./query-builder";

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
