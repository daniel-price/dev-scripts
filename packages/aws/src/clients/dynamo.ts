import {
  AttributeValue,
  BatchWriteItemCommand,
  DeleteItemCommand,
  DeleteItemInput,
  DeleteItemOutput,
  DescribeTableCommand,
  DynamoDBClient,
  ExecuteStatementCommand,
  GetItemCommand,
  GetItemInput,
  PutItemCommand,
  PutItemInput,
  PutItemOutput,
  ScanCommand,
  ScanInput,
  TableDescription,
  UpdateItemCommand,
  UpdateItemCommandInput,
} from "@aws-sdk/client-dynamodb";
import { marshall, unmarshall } from "@aws-sdk/util-dynamodb";
import {
  Async,
  Logger,
  Paginate,
  R,
  SourceValidationError,
} from "@daniel-price/util";
import { confirmChangeItems } from "@daniel-price/util/src/change-items";

import { yieldAll } from "../helpers/aws";
import { isDynamoValidationException } from "../helpers/error";
import { regionalAwsClient } from "../helpers/regionalAwsClient";

export const getDynamoDBClient = regionalAwsClient(DynamoDBClient);

export enum Filter {
  BEGINS_WITH = "begins_with",
}

type FilterExpression = {
  FilterExpression: string;
  ExpressionAttributeValues: Record<string, AttributeValue>;
};

type Options = {
  skipPrompt: boolean;
};

export function filterOptions(
  filterType: Filter,
  fieldName: string,
  value: unknown,
): FilterExpression {
  const filterExpression = `${filterType}(${fieldName}, :${fieldName})`;

  return {
    FilterExpression: filterExpression,
    ExpressionAttributeValues: marshall({
      [`:${fieldName}`]: value,
    }),
  };
}

export async function put(
  client: DynamoDBClient,
  tableName: string,
  item: Record<string, unknown>,
): Promise<PutItemOutput> {
  const marshalledItem = marshall(item);

  const params: PutItemInput = { TableName: tableName, Item: marshalledItem };
  const result = await client.send(new PutItemCommand(params));

  Logger.info("put result", result);

  return result;
}

export async function get(
  client: DynamoDBClient,
  tableName: string,
  attributeName: string,
  attributeValue: AttributeValue,
): Promise<Record<string, AttributeValue> | undefined> {
  const params: GetItemInput = {
    TableName: tableName,
    Key: {
      [attributeName]: attributeValue,
    },
  };
  const result = await client.send(new GetItemCommand(params));

  Logger.info("get result", result);

  return result.Item;
}

export function scan<T>(
  client: DynamoDBClient,
  tableName: string,
  runtype: R.Runtype.Core<T>,
  options: Partial<ScanInput> = {},
): AsyncGenerator<T> {
  const params: ScanInput = {
    TableName: tableName,
    ...options,
  };

  return yieldAll(async (token?: Record<string, AttributeValue>) => {
    try {
      const response = await client.send(
        new ScanCommand({ ...params, ExclusiveStartKey: token, Limit: 1000 }),
      );

      if (!response.Items) throw new Error("No items on scan result");

      const unmarshalledItems = response.Items.map((i) => unmarshall(i)) as T[];

      const results = R.assertType(R.Array(runtype), unmarshalledItems);

      const nextToken = response.LastEvaluatedKey;
      return { results, nextToken };
    } catch (error) {
      Logger.error("Error during scan operation", error);
      throw error;
    }
  });
}

async function fetchPartiqlPage<T>(
  client: DynamoDBClient,
  statement: string,
  runtype: R.Runtype.Core<T>,
  token?: string,
): Promise<Paginate.Page<T, string>> {
  let data;
  try {
    data = await client.send(
      new ExecuteStatementCommand({
        Statement: statement,
        NextToken: token,
      }),
    );
  } catch (error) {
    if (!isDynamoValidationException(error)) {
      throw error;
    }

    throw new SourceValidationError(
      "The partiql statement provided is invalid",
      statement,
      { cause: error },
    );
  }

  const { Items, NextToken: newToken } = data;
  if (!Items) throw new Error("No items on partiql result");

  const unmarshalledItems = Items.map((item) => unmarshall(item));

  return {
    results: R.assertType(R.Array(runtype), unmarshalledItems),
    nextToken: newToken,
  };
}

export async function partiql<T>(
  client: DynamoDBClient,
  statement: string,
  runtype: R.Runtype.Core<T>,
  nextToken?: string,
): Promise<T[]> {
  return Paginate.paginate<T, string>(
    (token) => fetchPartiqlPage(client, statement, runtype, token),
    nextToken,
  );
}

export async function deleteItems(
  client: DynamoDBClient,
  tableName: string,
  keysGenerator: AsyncGenerator<Record<string, unknown>>,
  options: Partial<Options> & { totalCount?: number } = {},
): Promise<void> {
  const batchSize = 25; // DynamoDB batch write limit
  const batchGenerator = Async.batch(keysGenerator, batchSize);
  let totalCount = 0;
  for await (const batch of batchGenerator) {
    if (!options.skipPrompt) {
      await confirmChangeItems("delete items", batch);
    }
    const deleteRequests = batch.map((key) => ({
      DeleteRequest: {
        Key: marshall(key),
      },
    }));
    if (!deleteRequests.length) continue;

    await client.send(
      new BatchWriteItemCommand({
        RequestItems: {
          [tableName]: deleteRequests,
        },
      }),
    );
    totalCount += batch.length;
    Logger.info(
      `Deleted batch of ${
        batch.length
      } items from ${tableName}, total: ${totalCount}${
        options.totalCount ? `/${options.totalCount}` : ""
      }`,
    );
  }
}

export async function deleteItem(
  client: DynamoDBClient,
  tableName: string,
  key: Record<string, string>,
  options: Partial<Options> = {},
): Promise<DeleteItemOutput> {
  if (!options.skipPrompt) {
    await confirmChangeItems(`delete item from ${tableName}`, [key]);
  }

  const marshalledKey = marshall(key);
  const params: DeleteItemInput = {
    TableName: tableName,
    Key: marshalledKey,
  };
  const result = await client.send(new DeleteItemCommand(params));

  return result;
}

export async function describeTable(
  client: DynamoDBClient,
  tableName: string,
): Promise<TableDescription> {
  const data = await client.send(
    new DescribeTableCommand({
      TableName: tableName,
    }),
  );

  const res = data.Table;
  if (!res) throw new Error(`Table ${tableName} not found`);
  return res;
}

export async function update(
  client: DynamoDBClient,
  tableName: string,
  key: Record<string, AttributeValue>,
  updateObject: Record<string, AttributeValue>,
): Promise<void> {
  const updateExpression = `SET ${Object.keys(updateObject)
    .map((key) => `#${key} = :${key}`)
    .join(", ")}`;
  const expressionAttributeNames = Object.keys(updateObject).reduce(
    (acc, key) => ({ ...acc, [`#${key}`]: key }),
    {},
  );

  const expressionAttributeValues = Object.keys(updateObject).reduce(
    (acc, key) => ({ ...acc, [`:${key}`]: updateObject[key] }),
    {},
  );

  const updateCmd: UpdateItemCommandInput = {
    TableName: tableName,
    Key: key,
    UpdateExpression: updateExpression,
    ExpressionAttributeNames: expressionAttributeNames,
    ExpressionAttributeValues: expressionAttributeValues,
  };

  await client.send(new UpdateItemCommand(updateCmd));
}
