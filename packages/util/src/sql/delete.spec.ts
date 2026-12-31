import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "bun:test";

import { deleteAll } from "./delete";
import { select } from "./select";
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
  personRuntype,
  seedPeople,
  uniqueTableName,
} from "./test-support/table-fixtures";

describe("Sql.deleteAll", () => {
  let env: PgTestEnvironment;
  let table: string;

  beforeAll(async () => {
    env = await createPgTestEnvironment();
  });

  afterAll(async () => {
    await env.close();
  });

  beforeEach(async () => {
    table = uniqueTableName("delete");
    await createPersonTable(env.client, table);
    await seedPeople(env.client, table, [
      { id: 1, name: "name_1", age: 10 },
      { id: 2, name: "name_2", age: 20 },
    ]);
    env.flushStatements();
  });

  afterEach(async () => {
    await dropTable(env.client, table);
  });

  it("removes matching rows when a WHERE clause is provided", async () => {
    await deleteAll(env.client, table).withWheres({ name: "name_1" });

    const statements = env.flushStatements();
    expectSqlStatements(statements, [
      `DELETE FROM "${table}" WHERE "name" = $1`,
    ]);
    expectParamStatements(statements, [["name_1"]]);

    const result = await select(env.client, table, personRuntype);
    expect(result.count).toBe(1);
    expect(result.records).toEqual([{ id: 2, name: "name_2", age: 20 }]);
  });

  it("combines multiple chained helpers", async () => {
    const bare = table.slice("delete_".length);
    await deleteAll(env.client, bare).withTablePrefix("delete").withWheres({
      id: 2,
    });

    const statements = env.flushStatements();
    expectSqlStatements(statements, [`DELETE FROM "${table}" WHERE "id" = $1`]);
    expectParamStatements(statements, [[2]]);
  });

  it("rejects obsolete trailing filters without deleting any rows", async () => {
    // @ts-expect-error old positional options are no longer supported; simulate a JS caller
    const query = deleteAll(env.client, table, { wheres: { id: 2 } });
    await expect(Promise.resolve(query)).rejects.toThrow(
      "no longer accepts trailing options",
    );
    expect(env.flushStatements()).toEqual([]);
    const result = await select(env.client, table, personRuntype);
    expect(result.count).toBe(2);
  });

  it("removes every row when no WHERE clause is provided", async () => {
    await deleteAll(env.client, table);

    expectSqlStatements(env.flushStatements(), [`DELETE FROM "${table}"`]);

    const result = await select(env.client, table, personRuntype);
    expect(result.count).toBe(0);
    expect(result.records).toEqual([]);
  });
});
