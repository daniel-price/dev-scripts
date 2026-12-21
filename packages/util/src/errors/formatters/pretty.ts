import util from "util";

import * as Terminal from "../../terminal";
import type { ErrorFormatter, LoggedError } from "../types";

function indent(text: string, spaces: number): string {
  const prefix = " ".repeat(spaces);
  return text
    .split("\n")
    .map((line) => (line.length > 0 ? `${prefix}${line}` : line))
    .join("\n");
}

function formatUnknownValue(value: unknown): string {
  return indent(util.inspect(value, { depth: null, colors: false }), 2);
}

function formatCauseMessage(cause: LoggedError): string {
  const message = cause.message.trim();
  const base = message.startsWith("Error:") ? message : `Error: ${message}`;
  if (cause.unknownValue === undefined) {
    return base;
  }
  return `${base}\n${formatUnknownValue(cause.unknownValue)}`;
}

export class PrettyErrorFormatter implements ErrorFormatter {
  format(error: LoggedError): string {
    const stream = process.stderr;
    const header = error.context ?? error.message;
    const parts = [
      `${Terminal.red("[ERROR]", stream)} ${Terminal.red(header, stream)}`,
    ];

    const showDomainMessage =
      error.context !== undefined && error.message !== error.context;
    const details = error.humanReadableDetails;

    if (showDomainMessage) {
      parts.push("", "caused by:", `  ${error.message}`);
    }

    if (details) {
      if (showDomainMessage) {
        parts.push("");
      }
      parts.push(
        error.humanReadableDetailsBlock ? details : indent(details, 2),
      );
    }

    if (error.unknownValue !== undefined && !showDomainMessage) {
      parts.push("", formatUnknownValue(error.unknownValue));
    }

    let cause = error.cause;
    while (cause) {
      parts.push("", "caused by:", formatCauseMessage(cause));
      cause = cause.cause;
    }

    if (error.stack && error.stack.length > 0) {
      parts.push("");
      parts.push("  Stack:");
      parts.push(
        Terminal.dim(
          error.stack.map((line) => `    ${line}`).join("\n"),
          stream,
        ),
      );
    }

    return parts.join("\n");
  }
}

export const prettyErrorFormatter = new PrettyErrorFormatter();
