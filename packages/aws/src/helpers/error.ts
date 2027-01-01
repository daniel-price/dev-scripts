import {
  CloudFormationServiceException,
  StackStatus,
} from "@aws-sdk/client-cloudformation";
import { DynamoDBServiceException } from "@aws-sdk/client-dynamodb";

type T_SdkError = {
  Code: string;
};

export function isSdkError(error: unknown): error is T_SdkError {
  return error instanceof Error && Object.hasOwn(error, "Code");
}

export function isDynamoValidationException(
  error: unknown,
): error is DynamoDBServiceException {
  return (
    error instanceof DynamoDBServiceException &&
    error.name === "ValidationException"
  );
}

/** Only known polling failures are safe to convert into a stack status. */
export function recoverStackStatus(
  error: unknown,
): StackStatus | "Unknown - throttled" {
  if (error instanceof CloudFormationServiceException) {
    if (
      error.name === "ValidationError" &&
      error.message.includes("does not exist")
    ) {
      return StackStatus.DELETE_COMPLETE;
    }
    if (
      error.name === "Throttling" ||
      error.name === "ThrottlingException" ||
      ("Code" in error && error.Code === "Throttling")
    )
      return "Unknown - throttled";
  }
  throw error;
}
