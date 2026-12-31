import { buildQuery, ExtractOptions } from "../query-builder";
import { ParamsWithoutFirst } from "../types";
import {
  constructWhere,
  prefixedTableName,
  SQL,
  sql,
  withTablePrefix,
  withWheres,
} from "./util";

type Updateable = Record<string, unknown>;

const withs = { withTablePrefix, withWheres };

async function updateInternal<T extends Updateable>(
  options: ExtractOptions<typeof withs>,
  client: SQL,
  table: string,
  set: T,
): Promise<void> {
  const setClause = Object.entries(set)
    .map(([key, value]) => sql`${sql(key)} = ${value}`)
    .reduce((prev, curr) => sql`${prev}, ${curr}`);

  await client`
UPDATE ${sql(prefixedTableName(table, options))}
SET ${setClause}
${constructWhere(options.wheres)}`;
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export function update(
  ...[client, table, set]: ParamsWithoutFirst<typeof updateInternal>
) {
  return buildQuery(async (options) => {
    await updateInternal(options, client, table, set);
  }, withs);
}
