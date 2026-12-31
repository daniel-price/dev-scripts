import { describe, expect, it } from "bun:test";
import { S3Client } from "@aws-sdk/client-s3";

import { headObject } from "./s3";

function clientWithResponse(statusCode: number): S3Client {
  return new S3Client({
    region: "eu-west-1",
    credentials: { accessKeyId: "test", secretAccessKey: "test" },
    maxAttempts: 1,
    requestHandler: {
      handle: async () => ({ response: { statusCode, headers: {} } }),
    },
  });
}

describe("headObject", () => {
  it("returns true for a successful HEAD", async () => {
    expect(await headObject(clientWithResponse(200), "bucket", "key")).toBe(
      true,
    );
  });

  it("returns false for a 404 response", async () => {
    expect(await headObject(clientWithResponse(404), "bucket", "key")).toBe(
      false,
    );
  });

  for (const statusCode of [400, 403, 500, 503]) {
    it(`propagates a ${statusCode} response`, async () => {
      await expect(
        headObject(clientWithResponse(statusCode), "bucket", "key"),
      ).rejects.toMatchObject({ $metadata: { httpStatusCode: statusCode } });
    });
  }

  it("propagates transport errors", async () => {
    const error = new Error("connection reset");
    const client = new S3Client({
      region: "eu-west-1",
      credentials: { accessKeyId: "test", secretAccessKey: "test" },
      maxAttempts: 1,
      requestHandler: {
        handle: async (): Promise<never> => {
          throw error;
        },
      },
    });
    await expect(headObject(client, "bucket", "key")).rejects.toBe(error);
  });
});
