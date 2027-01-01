import * as Logger from "./logger";
import * as R from "./runtypes";

export function stringify(obj: string | object, prettyPrint = true): string {
  try {
    if (typeof obj === "string") return obj;
    if (prettyPrint) return JSON.stringify(obj, replacer, 2);
    return JSON.stringify(obj);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    Logger.error("Unable to stringify json", error);
    return "--NULL--";
  }
}

export function parse<T>(jsonString: string, runtype: R.Runtype.Core<T>): T {
  const parsed = JSON.parse(jsonString, reviver);
  return R.assertType(runtype, parsed);
}

export function parseArray<T>(
  jsonString: string,
  runtype: R.Runtype.Core<T>,
): Array<T> {
  const result = parse(jsonString, R.Array(runtype));
  if (!Array.isArray(result))
    throw new Error("Parsed json string but it is not an array");
  return result;
}

function replacer(
  _key: string,
  value: Record<string, unknown>,
): Record<string, unknown> {
  if (value instanceof Map) {
    return {
      dataType: "Map",
      value: Array.from(value.entries()),
    };
  }

  if (value instanceof Set) {
    return {
      dataType: "Set",
      value: Array.from(value),
    };
  }

  return value;
}

function reviver(
  _key: string,
  value: Record<string, unknown>,
): Record<string, unknown> | Map<unknown, unknown> | Set<unknown> {
  if (typeof value === "object" && value !== null) {
    if (value.dataType === "Map" && Array.isArray(value.value)) {
      return new Map(value.value);
    }

    if (value.dataType === "Set" && Array.isArray(value.value)) {
      return new Set(value.value);
    }
  }
  return value;
}
