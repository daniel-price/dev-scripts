import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "bun:test";

import { insert } from "./insert";
import {
  expectParamStatements,
  expectSqlStatements,
} from "./test-support/expect-statements";
import {
  createPgTestEnvironment,
  PgTestEnvironment,
} from "./test-support/pg-environment";
import {
  createPersonTable,
  dropTable,
  uniqueTableName,
} from "./test-support/table-fixtures";

describe("Sql.insert", () => {
  let env: PgTestEnvironment;
  let table: string;

  beforeAll(async () => {
    env = await createPgTestEnvironment();
  });

  afterAll(async () => {
    await env.close();
  });

  beforeEach(async () => {
    table = uniqueTableName("insert");
    await createPersonTable(env.client, table);
    env.flushStatements();
  });

  afterEach(async () => {
    await dropTable(env.client, table);
  });

  it("parameterizes and binds a single-row insert", async () => {
    await insert(env.client, table, [{ id: 1, name: "name_1", age: 10 }]);

    const statements = env.flushStatements();
    expectSqlStatements(statements, [
      `INSERT INTO "${table}" ("id", "name", "age") VALUES($1, $2, $3)`,
    ]);
    expectParamStatements(statements, [[1, "name_1", 10]]);
  });

  it("supports a chained table prefix", async () => {
    const bare = table.slice("insert_".length);
    await insert(env.client, bare, [
      { id: 1, name: "name_1", age: 10 },
    ]).withTablePrefix("insert");

    const statements = env.flushStatements();
    expectSqlStatements(statements, [
      `INSERT INTO "${table}" ("id", "name", "age") VALUES($1, $2, $3)`,
    ]);
    expectParamStatements(statements, [[1, "name_1", 10]]);
  });

  it("preserves the explicit generic with chained options", async () => {
    const bare = table.slice("insert_".length);
    await insert<{ id: number; name: string; age: number }>(env.client, bare, [
      { id: 1, name: "name_1", age: 10 },
    ]).withTablePrefix("insert");

    const statements = env.flushStatements();
    expectSqlStatements(statements, [
      `INSERT INTO "${table}" ("id", "name", "age") VALUES($1, $2, $3)`,
    ]);
    expectParamStatements(statements, [[1, "name_1", 10]]);

    const _typechecks = (): void => {
      // @ts-expect-error items must match the explicit generic argument
      void insert<{ id: number }>(env.client, table, [{ id: "1" }]);
    };
    void _typechecks;
  });

  it("rejects obsolete trailing options before issuing a query", async () => {
    const query = insert(
      env.client,
      table,
      [{ id: 1, name: "name_1", age: 10 }],
      // @ts-expect-error old positional options are no longer supported; simulate a JS caller
      { tablePrefix: "insert" },
    );
    await expect(Promise.resolve(query)).rejects.toThrow(
      "no longer accepts trailing options",
    );
    expect(env.flushStatements()).toEqual([]);
  });

  it("parameterizes a multi-row insert with one flat bind param list", async () => {
    await insert(env.client, table, [
      { id: 3, name: "name_3", age: 30 },
      { id: 4, name: "name_4", age: 40 },
    ]);

    const statements = env.flushStatements();
    expectSqlStatements(statements, [
      `INSERT INTO "${table}" ("id", "name", "age") VALUES($1, $2, $3),($4, $5, $6)`,
    ]);
    expectParamStatements(statements, [[3, "name_3", 30, 4, "name_4", 40]]);
  });
});
