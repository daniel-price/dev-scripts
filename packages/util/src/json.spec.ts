import { describe, expect, it, spyOn } from "bun:test";

import * as Json from "./json";
import * as Logger from "./logger";
import * as R from "./runtypes";

describe("Json error handling", () => {
  it("logs the actual serialization error when returning a fallback", () => {
    const error = new TypeError("cannot serialize");
    const log = spyOn(Logger, "error").mockImplementation((): void => {});
    try {
      const value = {
        toJSON(): never {
          throw error;
        },
      };
      expect(Json.stringify(value)).toBe("--NULL--");
      expect(log).toHaveBeenCalledWith("Unable to stringify json", error);
    } finally {
      log.mockRestore();
    }
  });

  it("propagates unexpected serialization errors unchanged", () => {
    const error = new Error("unexpected");
    const value = {
      toJSON(): never {
        throw error;
      },
    };
    expect(() => Json.stringify(value)).toThrow(error);
  });

  it("propagates invalid JSON and validation errors without logging twice", () => {
    const log = spyOn(Logger, "error").mockImplementation((): void => {});
    try {
      expect(() => Json.parse("{", R.String)).toThrow(SyntaxError);
      expect(() => Json.parse("123", R.String)).toThrow(R.TypeValidationError);
      expect(log).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });
});
