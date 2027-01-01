import { describe, expect, it } from "bun:test";
import {
  CloudFormationServiceException,
  StackStatus,
} from "@aws-sdk/client-cloudformation";

import { recoverStackStatus } from "./error";

function serviceError(
  name: string,
  message: string,
): CloudFormationServiceException {
  return new CloudFormationServiceException({
    name,
    message,
    $fault: "client",
    $metadata: { httpStatusCode: 400 },
  });
}

describe("recoverStackStatus", () => {
  it("recognises a missing stack", () => {
    expect(
      recoverStackStatus(
        serviceError("ValidationError", "Stack with id test does not exist"),
      ),
    ).toBe(StackStatus.DELETE_COMPLETE);
  });

  it("recognises throttling", () => {
    expect(
      recoverStackStatus(serviceError("Throttling", "Rate exceeded")),
    ).toBe("Unknown - throttled");
  });

  it("does not confuse another ValidationError with deletion", () => {
    const error = serviceError("ValidationError", "Invalid stack name");
    expect(() => recoverStackStatus(error)).toThrow(error);
  });

  it("does not confuse a generic error with deletion", () => {
    const error = new Error("does not exist");
    expect(() => recoverStackStatus(error)).toThrow(error);
  });

  it("propagates permission errors", () => {
    const error = serviceError("AccessDenied", "Access denied");
    expect(() => recoverStackStatus(error)).toThrow(error);
  });
});
