import { describe, expect, it } from "bun:test";

import { Format } from "../index";

describe("Format.graphql", () => {
  it("formats a GraphQL query", async () => {
    expect(await Format.graphql("query{hello}")).toBe("query {\n  hello\n}\n");
  });

  it("preserves invalid GraphQL unchanged", async () => {
    const input = "query {";
    expect(await Format.graphql(input)).toBe(input);
  });

  it("preserves non-GraphQL input unchanged", async () => {
    const input = '{"hello":"world"}';
    expect(await Format.graphql(input)).toBe(input);
  });
});
